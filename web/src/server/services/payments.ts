// payments service [B]
//
// Money received against an order: the advance (taken at booking by
// booking.ts), the balance at delivery, and anything in between. Used by the
// /api/orders/:id/payments Route Handlers and, directly, by Server Components
// that want an order's payments without going through the API.
//
// Balance due = order total - sum of its payments (0 for a cancelled order).
// It is always computed from the payments table, never stored, so it can't
// drift out of step.
//
// Recording a payment (one transaction):
//
//   BEGIN
//   SELECT id FROM orders WHERE id = $1 FOR UPDATE       -- row lock: payments for one order queue here
//   SELECT total, sum(payments) ... WHERE id = $1        -- a NEW statement, so it sees payments committed while we waited
//   cancelled? -> 422 ORDER_CANCELLED    nothing due? -> 422 NOTHING_DUE
//   amount > balance? -> 422 OVERPAYMENT                                  (ROLLBACK)
//   INSERT INTO payments ...
//   COMMIT
//
// Two people taking the last of the balance at the same moment: the second
// waits on the lock, then sees the new balance and is refused, so an order is
// never paid more than its total.
// Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import type { PoolClient } from 'pg';
import { db, withTransaction, type Queryable } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import { formatRs } from '@/lib/format';
import type {
  OrderPayments,
  Payment,
  PaymentKind,
  PaymentMethod,
  PaymentSummary,
  RecordPaymentData,
} from '@/lib/validators/order';
import type { SessionUser } from '@/lib/validators/auth';

interface OrderRow {
  id: number;
  order_no: string;
  customer_id: number;
  status: string;
  total: number;
  paid: number;
}

interface PaymentRow {
  id: number;
  order_id: number;
  amount: number;
  method: PaymentMethod;
  kind: PaymentKind;
  note: string | null;
  received_by_name: string | null;
  created_at: Date;
}

/** Constant SQL, never user input. paid is cast to bigint so pg returns a JS number. */
const ORDER_SELECT = `
  SELECT o.id, o.order_no, o.customer_id, o.status, o.total,
         COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id), 0)::bigint AS paid
    FROM orders o
   WHERE o.id = $1`;

const PAYMENT_SELECT = `
  SELECT p.id, p.order_id, p.amount, p.method, p.kind, p.note, u.name AS received_by_name, p.created_at
    FROM payments p
    LEFT JOIN users u ON u.id = p.received_by`;

/** Balance due: what is left to pay, never negative, 0 once an order is cancelled. */
export function balanceDue(order: { status: string; total: number; paid: number }): number {
  return order.status === 'cancelled' ? 0 : Math.max(0, order.total - order.paid);
}

function toSummary(r: OrderRow): PaymentSummary {
  return {
    orderId: r.id,
    orderNo: r.order_no,
    status: r.status,
    total: r.total,
    paid: r.paid,
    balance: balanceDue(r),
  };
}

function toPayment(r: PaymentRow): Payment {
  return {
    id: r.id,
    orderId: r.order_id,
    amount: r.amount,
    method: r.method,
    kind: r.kind,
    note: r.note,
    receivedBy: r.received_by_name,
    createdAt: r.created_at.toISOString(),
  };
}

async function findOrder(q: Queryable, orderId: number): Promise<OrderRow> {
  const { rows } = await q.query<OrderRow>(ORDER_SELECT, [orderId]);
  if (!rows[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return rows[0];
}

/**
 * Locks the order row until COMMIT, then reads it with its payments sum.
 *
 * The lock must be its own statement. Under READ COMMITTED each statement
 * sees the data as it was when that statement started, so a
 * "SELECT ..., (SELECT sum(...)) ... FOR UPDATE" that waited for the lock
 * would still add up the payments from before the wait and miss the payment
 * that the other transaction just committed (found by the live race check:
 * both payments went through). The SELECT after the lock starts fresh and
 * sees it.
 */
async function lockOrder(tx: PoolClient, orderId: number): Promise<OrderRow> {
  const { rows } = await tx.query<{ id: number }>('SELECT id FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
  if (!rows[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return findOrder(tx, orderId);
}

/**
 * GET /api/orders/:id/payments: every payment on the order, oldest first,
 * with the total, paid and balance due. The owner sees any order; a customer
 * only their own (403 otherwise). 404 if the order doesn't exist.
 */
export async function getOrderPayments(orderId: number, user: SessionUser): Promise<OrderPayments> {
  // Both at once to save a trip to the database. Nothing is returned until the
  // ownership check below has passed.
  const [order, { rows }] = await Promise.all([
    findOrder(db, orderId),
    db.query<PaymentRow>(`${PAYMENT_SELECT} WHERE p.order_id = $1 ORDER BY p.created_at, p.id`, [orderId]),
  ]);
  if (user.role === 'customer' && order.customer_id !== user.id) throw AppError.forbidden();
  return { payments: rows.map(toPayment), summary: toSummary(order) };
}

export interface RecordPaymentResult {
  payment: Payment;
  /** The order's money position after this payment. */
  summary: PaymentSummary;
}

/**
 * Records one payment in a transaction that locks the order row, so the
 * balance check and the insert can't be split by another payment.
 *
 * 404 ORDER_NOT_FOUND | 422 ORDER_CANCELLED, NOTHING_DUE,
 * OVERPAYMENT (details: total, paid, balance, requested)
 */
export async function recordPayment(
  orderId: number,
  input: RecordPaymentData,
  user: SessionUser,
): Promise<RecordPaymentResult> {
  return withTransaction((tx) => recordInTransaction(tx, orderId, input, user));
}

async function recordInTransaction(
  tx: PoolClient,
  orderId: number,
  input: RecordPaymentData,
  user: SessionUser,
): Promise<RecordPaymentResult> {
  const order = await lockOrder(tx, orderId);

  if (order.status === 'cancelled') {
    throw AppError.unprocessable('ORDER_CANCELLED', `${order.order_no} is cancelled, so it can't take payments`);
  }
  const balance = balanceDue(order);
  if (balance === 0) {
    throw AppError.unprocessable('NOTHING_DUE', `${order.order_no} is already fully paid`, {
      total: order.total,
      paid: order.paid,
      balance: 0,
      requested: input.amount,
    });
  }
  if (input.amount > balance) {
    throw AppError.unprocessable(
      'OVERPAYMENT',
      `Only ${formatRs(balance)} is due on ${order.order_no}, so ${formatRs(input.amount)} is too much`,
      { total: order.total, paid: order.paid, balance, requested: input.amount },
    );
  }

  // Saved and read back with the receiver's name in one trip to the database.
  const { rows: saved } = await tx.query<PaymentRow>(
    `WITH p AS (
       INSERT INTO payments (order_id, amount, method, kind, note, received_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *
     )
     SELECT p.id, p.order_id, p.amount, p.method, p.kind, p.note, u.name AS received_by_name, p.created_at
       FROM p
       LEFT JOIN users u ON u.id = p.received_by`,
    [orderId, input.amount, input.method, input.kind, input.note, user.id],
  );

  const paid = order.paid + input.amount;
  return { payment: toPayment(saved[0]!), summary: toSummary({ ...order, paid }) };
}
