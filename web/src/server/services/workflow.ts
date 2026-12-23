// workflow service [C]
//
// Moves pieces and whole orders through their statuses, and reads the history.
// Which moves exist and who may make them is in workflow/stateMachine.ts; this
// file adds the rules that need the database, and saves the change.
//
// Every change is one transaction:
//
//   BEGIN
//   SELECT ... FROM orders WHERE id = $1 FOR UPDATE   -- row lock: changes to one order queue here
//   check the rules                                   -- 403 / 422 (ROLLBACK)
//   UPDATE order_items / orders
//   INSERT INTO order_status_history
//   COMMIT
//   emit the events                                   -- only after the change is really saved
//
// The lock matters when two karigars finish the last two pieces of an order at
// the same moment: the second waits, then sees the first piece ready, so
// order.ready fires exactly once. Payments take the same lock, so the balance
// can't change while an order is being delivered.
// Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import type { PoolClient } from 'pg';
import { db, withTransaction } from '@/server/db';
import { orderEvents } from '@/server/events/orderEvents';
import { AppError } from '@/server/http/AppError';
import { releaseCapacity } from '@/server/services/booking';
import {
  checkMove,
  deriveOrderStatus,
  ITEM_MOVES,
  ORDER_MOVES,
  type Move,
  type OrderStatus,
} from '@/server/workflow/stateMachine';
import { formatRs, statusLabel } from '@/lib/format';
import type { Role, SessionUser } from '@/lib/validators/auth';
import type {
  HistoryEntry,
  ItemStatusData,
  ItemStatusResult,
  OrderStatusData,
  OrderStatusResult,
} from '@/lib/validators/workflow';

interface OrderRow {
  id: number;
  order_no: string;
  customer_id: number;
  due_date: string;
  status: OrderStatus;
  total: number;
}

interface ItemRow {
  id: number;
  status: OrderStatus;
  karigar_id: number | null;
  karigar_active: boolean | null;
}

/** Locks the order until COMMIT. 404 if it doesn't exist. */
async function lockOrder(tx: PoolClient, orderId: number): Promise<OrderRow> {
  const { rows } = await tx.query<OrderRow>(
    'SELECT id, order_no, customer_id, due_date, status, total FROM orders WHERE id = $1 FOR UPDATE',
    [orderId],
  );
  if (!rows[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return rows[0];
}

/** The order's pieces. Read after the lock, so they can't change under us. */
async function loadItems(tx: PoolClient, orderId: number): Promise<ItemRow[]> {
  const { rows } = await tx.query<ItemRow>(
    `SELECT oi.id, oi.status, oi.karigar_id, k.is_active AS karigar_active
       FROM order_items oi
       LEFT JOIN users k ON k.id = oi.karigar_id
      WHERE oi.order_id = $1
      ORDER BY oi.id`,
    [orderId],
  );
  return rows;
}

/** 422 if there is no such move, 403 if it isn't for this role. */
function assertMove(moves: readonly Move[], what: 'item' | 'order', from: OrderStatus, to: OrderStatus, role: Role): void {
  const result = checkMove(moves, from, to, role);
  if (result === 'invalid') {
    throw AppError.unprocessable(
      'INVALID_TRANSITION',
      `Cannot move ${what} from ${statusLabel(from)} to ${statusLabel(to)}`,
      { from, to },
    );
  }
  if (result === 'forbidden') throw AppError.forbidden();
}

async function addHistory(
  tx: PoolClient,
  entry: { orderId: number; itemId: number | null; from: OrderStatus; to: OrderStatus; userId: number; note: string | null },
): Promise<void> {
  await tx.query(
    `INSERT INTO order_status_history (order_id, order_item_id, from_status, to_status, changed_by, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [entry.orderId, entry.itemId, entry.from, entry.to, entry.userId, entry.note],
  );
}

// ---------------------------------------------------------------------------
// One piece
// ---------------------------------------------------------------------------

/**
 * PATCH /api/orders/:id/items/:itemId/status. A karigar moves only their own
 * pieces. The order's status follows its pieces (deriveOrderStatus).
 *
 * 404 ORDER_NOT_FOUND, ITEM_NOT_FOUND | 403 someone else's piece, or a move
 * that isn't for this role | 422 INVALID_TRANSITION, KARIGAR_REQUIRED
 */
export async function changeItemStatus(
  orderId: number,
  itemId: number,
  input: ItemStatusData,
  user: SessionUser,
  requestId: string,
): Promise<ItemStatusResult> {
  const to = input.status;

  const { order, from, orderStatus } = await withTransaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    const items = await loadItems(tx, orderId);
    const item = items.find((i) => i.id === itemId);
    if (!item) throw AppError.notFound('This order has no such item', 'ITEM_NOT_FOUND');

    // A karigar whose account was switched off may still hold a valid cookie.
    if (user.role === 'karigar' && (item.karigar_id !== user.id || !item.karigar_active)) throw AppError.forbidden();
    assertMove(ITEM_MOVES, 'item', item.status, to, user.role);
    if (to === 'cutting' && item.karigar_id === null) {
      throw AppError.unprocessable('KARIGAR_REQUIRED', 'Assign a karigar before cutting starts');
    }

    // ready_at is when the piece was last finished; sending it back clears it.
    await tx.query(
      `UPDATE order_items
          SET status = $2,
              ready_at = CASE WHEN $3::boolean THEN now() ELSE NULL END
        WHERE id = $1`,
      [itemId, to, to === 'ready'],
    );
    await addHistory(tx, { orderId, itemId, from: item.status, to, userId: user.id, note: input.note });

    const orderStatus = deriveOrderStatus(items.map((i) => (i.id === itemId ? to : i.status)));
    if (orderStatus !== order.status) {
      await tx.query('UPDATE orders SET status = $2 WHERE id = $1', [orderId, orderStatus]);
    }
    return { order, from: item.status, orderStatus };
  });

  const event = { orderId, orderNo: order.order_no, userId: user.id, requestId };
  orderEvents.emit('order.statusChanged', { ...event, itemId, from, to });
  if (orderStatus === 'ready' && order.status !== 'ready') orderEvents.emit('order.ready', event);

  return { item: { id: itemId, status: to }, order: { id: orderId, orderNo: order.order_no, status: orderStatus } };
}

// ---------------------------------------------------------------------------
// The whole order
// ---------------------------------------------------------------------------

/**
 * PATCH /api/orders/:id/status: deliver or cancel the whole order.
 *
 * 404 ORDER_NOT_FOUND | 403 another customer's order, or a customer delivering
 * 422 INVALID_TRANSITION, BALANCE_DUE (details: total, paid, balance)
 */
export async function changeOrderStatus(
  orderId: number,
  input: OrderStatusData,
  user: SessionUser,
  requestId: string,
): Promise<OrderStatusResult> {
  const to = input.status;

  const order = await withTransaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (user.role === 'customer' && order.customer_id !== user.id) throw AppError.forbidden();
    assertMove(ORDER_MOVES, 'order', order.status, to, user.role);

    if (to === 'delivered') await deliver(tx, order, input.override);
    else await cancel(tx, order);

    await addHistory(tx, { orderId, itemId: null, from: order.status, to, userId: user.id, note: input.note });
    return order;
  });

  const event = { orderId, orderNo: order.order_no, userId: user.id, requestId };
  orderEvents.emit('order.statusChanged', { ...event, itemId: null, from: order.status, to });
  if (to === 'delivered') orderEvents.emit('order.delivered', event);

  return { order: { id: orderId, orderNo: order.order_no, status: to } };
}

/** Ready -> Delivered: the balance must be 0 unless the owner overrides. */
async function deliver(tx: PoolClient, order: OrderRow, override: boolean): Promise<void> {
  // A new statement after the lock, so it counts a payment saved while we waited.
  const { rows } = await tx.query<{ paid: number }>(
    'SELECT COALESCE(sum(amount), 0)::bigint AS paid FROM payments WHERE order_id = $1',
    [order.id],
  );
  const paid = rows[0]!.paid;
  const balance = Math.max(0, order.total - paid);
  if (balance > 0 && !override) {
    throw AppError.unprocessable('BALANCE_DUE', `${formatRs(balance)} is still due on ${order.order_no}`, {
      total: order.total,
      paid,
      balance,
    });
  }
  await tx.query(`UPDATE order_items SET status = 'delivered' WHERE order_id = $1`, [order.id]);
  await tx.query(`UPDATE orders SET status = 'delivered', delivered_at = now() WHERE id = $1`, [order.id]);
}

/** Booked -> Cancelled: no cloth is cut yet, so the day's capacity is given back. */
async function cancel(tx: PoolClient, order: OrderRow): Promise<void> {
  const items = await loadItems(tx, order.id);
  const started = items.find((i) => i.status !== 'booked');
  if (started) assertMove(ORDER_MOVES, 'order', started.status, 'cancelled', 'owner');

  await tx.query(`UPDATE order_items SET status = 'cancelled' WHERE order_id = $1`, [order.id]);
  await tx.query(`UPDATE orders SET status = 'cancelled', cancelled_at = now() WHERE id = $1`, [order.id]);
  await releaseCapacity(tx, order.due_date, items.length);
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

/**
 * GET /api/orders/:id/history, oldest first. The owner sees any order; a
 * customer only their own, without staff names and notes. 403 / 404 otherwise.
 */
export async function getOrderHistory(orderId: number, user: SessionUser): Promise<HistoryEntry[]> {
  const { rows: orders } = await db.query<{ customer_id: number }>('SELECT customer_id FROM orders WHERE id = $1', [orderId]);
  if (!orders[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  if (user.role !== 'owner' && orders[0].customer_id !== user.id) throw AppError.forbidden();

  const { rows } = await db.query<{
    id: number;
    order_item_id: number | null;
    garment_name: string | null;
    from_status: string | null;
    to_status: string;
    changed_by_name: string | null;
    note: string | null;
    created_at: Date;
  }>(
    `SELECT h.id, h.order_item_id, g.name AS garment_name, h.from_status, h.to_status,
            u.name AS changed_by_name, h.note, h.created_at
       FROM order_status_history h
       LEFT JOIN order_items oi ON oi.id = h.order_item_id
       LEFT JOIN garment_types g ON g.code = oi.garment_code
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.order_id = $1
      ORDER BY h.created_at, h.id`,
    [orderId],
  );
  const isOwner = user.role === 'owner';
  return rows.map((r) => ({
    id: r.id,
    itemId: r.order_item_id,
    garmentName: r.garment_name,
    from: r.from_status,
    to: r.to_status,
    changedBy: isOwner ? r.changed_by_name : null,
    note: isOwner ? r.note : null,
    createdAt: r.created_at.toISOString(),
  }));
}
