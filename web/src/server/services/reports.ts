// reports service [B]
//
// The owner's reports, the two CSV exports, and the customer's "My orders".
// Used by the /api/reports/* Route Handlers and, directly, by the owner
// Reports page and the customer My orders page (Server Components).
//
//   getLoadReport        Eid-rush load: pieces booked per due date against capacity
//   getPayoutsReport     karigar payouts for one month, per karigar (paid / unpaid)
//   getRevenueReport     money received and orders booked per month, plus outstanding balances
//   getTurnaroundReport  days from booking to ready / delivered, per garment type
//   exportPayoutsCsv     one line per delivered piece in the month (streamed)
//   exportOrdersCsv      every order booked (or due) in a date range (streamed)
//   listCustomerOrders   a customer's own orders with their pieces
//
// Every report is one GROUP BY query over joined tables. Dates and months are
// counted in the shop's time zone (Asia/Karachi), not Neon's UTC.
// User input only ever travels as $1, $2 parameters.

import 'server-only';
import { db, SHOP_TIME_ZONE } from '@/server/db';
import { streamCsv } from '@/server/services/csv';
import { monthRange } from '@/lib/validators/order';
import type {
  CustomerOrder,
  CustomerOrderItem,
  GarmentTurnaround,
  KarigarPayout,
  LoadReport,
  OutstandingOrder,
  PayoutsReport,
  RevenueMonth,
  RevenueReport,
  TurnaroundReport,
} from '@/lib/validators/reports';

/** Most outstanding orders listed (the total still counts all of them). */
const OUTSTANDING_LIMIT = 50;
/** Most orders on the customer's page. */
const CUSTOMER_ORDERS_LIMIT = 100;

/** A timestamptz as a date in the shop's time zone (constant SQL, never user input). */
const localDate = (column: string) => `(${column} AT TIME ZONE '${SHOP_TIME_ZONE}')::date`;

// ---------------------------------------------------------------------------
// Eid-rush load
// ---------------------------------------------------------------------------

/**
 * One row per day from `from` to `to`: the capacity (the day's own row if a
 * booking created it, else the shop's current daily capacity), pieces booked,
 * and whether the shop is closed that day.
 */
export async function getLoadReport(from: string, to: string): Promise<LoadReport> {
  const { rows } = await db.query<{
    date: string;
    capacity: number;
    booked: number;
    closed: boolean;
    closed_reason: string | null;
  }>(
    `SELECT g.day::date::text AS date,
            COALESCE(dc.capacity, s.daily_capacity, 0) AS capacity,
            COALESCE(dc.booked_pieces, 0) AS booked,
            cd.date IS NOT NULL AS closed,
            cd.reason AS closed_reason
       FROM generate_series($1::date, $2::date, interval '1 day') AS g(day)
       LEFT JOIN shop s ON s.id = 1
       LEFT JOIN day_capacity dc ON dc.date = g.day::date
       LEFT JOIN closed_dates cd ON cd.date = g.day::date
      ORDER BY g.day`,
    [from, to],
  );

  const days = rows.map((r) => ({
    date: r.date,
    capacity: r.capacity,
    booked: r.booked,
    closed: r.closed,
    closedReason: r.closed_reason,
  }));

  let booked = 0;
  let capacity = 0;
  let fullDays = 0;
  let nearlyFullDays = 0;
  let peak: LoadReport['totals']['peak'] = null;
  for (const d of days) {
    booked += d.booked;
    if (d.booked > 0 && (!peak || d.booked > peak.booked)) {
      peak = { date: d.date, booked: d.booked, capacity: d.capacity };
    }
    if (d.closed) continue;
    capacity += d.capacity;
    if (d.capacity > 0 && d.booked >= d.capacity) fullDays++;
    else if (d.capacity > 0 && d.booked / d.capacity >= 0.8) nearlyFullDays++;
  }

  return { from, to, days, totals: { booked, capacity, fullDays, nearlyFullDays, peak } };
}

// ---------------------------------------------------------------------------
// Karigar payouts
// ---------------------------------------------------------------------------

/** Payouts earned in `month` (YYYY-MM), per karigar, biggest first. */
export async function getPayoutsReport(month: string): Promise<PayoutsReport> {
  const { from, to } = monthRange(month);
  const { rows } = await db.query<{
    karigar_id: number;
    name: string;
    phone: string;
    pieces: number;
    amount: number;
    paid: number;
  }>(
    `SELECT u.id AS karigar_id, u.name, u.phone,
            count(*) AS pieces,
            sum(kp.amount) AS amount,
            COALESCE(sum(kp.amount) FILTER (WHERE kp.paid_at IS NOT NULL), 0) AS paid
       FROM karigar_payouts kp
       JOIN users u ON u.id = kp.karigar_id
      WHERE kp.earned_on BETWEEN $1::date AND $2::date
      GROUP BY u.id, u.name, u.phone
      ORDER BY amount DESC, u.name`,
    [from, to],
  );

  const karigars: KarigarPayout[] = rows.map((r) => ({
    karigarId: r.karigar_id,
    name: r.name,
    phone: r.phone,
    pieces: r.pieces,
    amount: r.amount,
    paid: r.paid,
    unpaid: r.amount - r.paid,
  }));
  const totals = karigars.reduce(
    (t, k) => ({
      pieces: t.pieces + k.pieces,
      amount: t.amount + k.amount,
      paid: t.paid + k.paid,
      unpaid: t.unpaid + k.unpaid,
    }),
    { pieces: 0, amount: 0, paid: 0, unpaid: 0 },
  );
  return { month, karigars, totals };
}

// ---------------------------------------------------------------------------
// Revenue and outstanding balances
// ---------------------------------------------------------------------------

/**
 * Per month from `from` to `to` (YYYY-MM): money received, split by payment
 * kind, and the value of orders booked (cancelled orders left out). Months
 * with nothing still appear, as zeros. Plus every open order that still owes
 * money today (the balance is never stored, always total - payments).
 */
export async function getRevenueReport(from: string, to: string): Promise<RevenueReport> {
  const [{ rows: monthRows }, { rows: owing }] = await Promise.all([
    db.query<{
      month: string;
      received: number;
      advance: number;
      balance: number;
      other: number;
      booked: number;
      orders: number;
    }>(
      `WITH bounds AS (
         SELECT ($1::text || '-01')::date AS first_day,
                (($2::text || '-01')::date + interval '1 month')::date AS after_last
       ),
       months AS (
         SELECT to_char(g.m, 'YYYY-MM') AS month
           FROM bounds, generate_series(bounds.first_day, bounds.after_last - 1, interval '1 month') AS g(m)
       ),
       pay AS (
         SELECT to_char(p.created_at AT TIME ZONE '${SHOP_TIME_ZONE}', 'YYYY-MM') AS month,
                sum(p.amount) AS received,
                COALESCE(sum(p.amount) FILTER (WHERE p.kind = 'advance'), 0) AS advance,
                COALESCE(sum(p.amount) FILTER (WHERE p.kind = 'balance'), 0) AS balance,
                COALESCE(sum(p.amount) FILTER (WHERE p.kind = 'other'), 0) AS other
           FROM payments p, bounds
          WHERE p.created_at >= bounds.first_day::timestamp AT TIME ZONE '${SHOP_TIME_ZONE}'
            AND p.created_at < bounds.after_last::timestamp AT TIME ZONE '${SHOP_TIME_ZONE}'
          GROUP BY 1
       ),
       ord AS (
         SELECT to_char(o.booked_on, 'YYYY-MM') AS month, sum(o.total) AS booked, count(*) AS orders
           FROM orders o, bounds
          WHERE o.status <> 'cancelled'
            AND o.booked_on >= bounds.first_day AND o.booked_on < bounds.after_last
          GROUP BY 1
       )
       SELECT months.month,
              COALESCE(pay.received, 0) AS received,
              COALESCE(pay.advance, 0) AS advance,
              COALESCE(pay.balance, 0) AS balance,
              COALESCE(pay.other, 0) AS other,
              COALESCE(ord.booked, 0) AS booked,
              COALESCE(ord.orders, 0) AS orders
         FROM months
         LEFT JOIN pay ON pay.month = months.month
         LEFT JOIN ord ON ord.month = months.month
        ORDER BY months.month`,
      [from, to],
    ),
    db.query<{
      id: number;
      order_no: string;
      customer_name: string;
      customer_phone: string;
      due_date: string;
      status: string;
      total: number;
      paid: number;
      owing_count: number;
      owing_total: number;
    }>(
      `SELECT o.id, o.order_no, u.name AS customer_name, u.phone AS customer_phone,
              o.due_date, o.status, o.total, COALESCE(p.paid, 0) AS paid,
              count(*) OVER () AS owing_count,
              sum(o.total - COALESCE(p.paid, 0)) OVER ()::bigint AS owing_total
         FROM orders o
         JOIN users u ON u.id = o.customer_id
         LEFT JOIN (SELECT order_id, sum(amount) AS paid FROM payments GROUP BY order_id) p ON p.order_id = o.id
        WHERE o.status <> 'cancelled'
          AND o.total > COALESCE(p.paid, 0)
        ORDER BY o.due_date, o.id
        LIMIT ${OUTSTANDING_LIMIT}`,
    ),
  ]);

  const months: RevenueMonth[] = monthRows.map((r) => ({
    month: r.month,
    received: r.received,
    advance: r.advance,
    balance: r.balance,
    other: r.other,
    booked: r.booked,
    orders: r.orders,
  }));
  const orders: OutstandingOrder[] = owing.map((r) => ({
    id: r.id,
    orderNo: r.order_no,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    dueDate: r.due_date,
    status: r.status,
    total: r.total,
    paid: r.paid,
    balance: r.total - r.paid,
  }));

  return {
    from,
    to,
    months,
    totals: months.reduce(
      (t, m) => ({ received: t.received + m.received, booked: t.booked + m.booked, orders: t.orders + m.orders }),
      { received: 0, booked: 0, orders: 0 },
    ),
    outstanding: { total: owing[0]?.owing_total ?? 0, count: owing[0]?.owing_count ?? 0, orders },
  };
}

// ---------------------------------------------------------------------------
// Turnaround per garment type
// ---------------------------------------------------------------------------

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Pieces in orders delivered between `from` and `to`, per garment type: how
 * many days from booking until the piece was ready and until the order was
 * delivered, and how many were delivered on or before the due date.
 */
export async function getTurnaroundReport(from: string, to: string): Promise<TurnaroundReport> {
  const delivered = localDate('o.delivered_at');
  const { rows } = await db.query<{
    garment_code: string;
    garment_name: string;
    pieces: number;
    ready_pieces: number;
    ready_days: number | null;
    deliver_days: number;
    on_time: number;
  }>(
    `SELECT g.code AS garment_code, g.name AS garment_name,
            count(*) AS pieces,
            count(oi.ready_at) AS ready_pieces,
            sum(${localDate('oi.ready_at')} - o.booked_on)::bigint AS ready_days,
            sum(${delivered} - o.booked_on)::bigint AS deliver_days,
            count(*) FILTER (WHERE ${delivered} <= o.due_date) AS on_time
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN garment_types g ON g.code = oi.garment_code
      WHERE o.status = 'delivered'
        AND o.delivered_at IS NOT NULL
        AND ${delivered} BETWEEN $1::date AND $2::date
      GROUP BY g.code, g.name
      ORDER BY pieces DESC, g.name`,
    [from, to],
  );

  const garments: GarmentTurnaround[] = rows.map((r) => ({
    garmentCode: r.garment_code,
    garmentName: r.garment_name,
    pieces: r.pieces,
    avgDaysToReady: r.ready_pieces > 0 && r.ready_days !== null ? round1(r.ready_days / r.ready_pieces) : null,
    avgDaysToDeliver: round1(r.deliver_days / r.pieces),
    onTime: r.on_time,
    onTimePct: Math.round((r.on_time / r.pieces) * 100),
  }));

  const pieces = rows.reduce((s, r) => s + r.pieces, 0);
  const onTime = rows.reduce((s, r) => s + r.on_time, 0);
  const deliverDays = rows.reduce((s, r) => s + r.deliver_days, 0);
  return {
    from,
    to,
    garments,
    totals: {
      pieces,
      onTime,
      onTimePct: pieces > 0 ? Math.round((onTime / pieces) * 100) : 0,
      avgDaysToDeliver: pieces > 0 ? round1(deliverDays / pieces) : null,
    },
  };
}

// ---------------------------------------------------------------------------
// CSV exports (streamed)
// ---------------------------------------------------------------------------

/** GET /api/reports/payouts/export?month= : one line per delivered piece, by karigar. */
export function exportPayoutsCsv(month: string): Promise<Response> {
  const { from, to } = monthRange(month);
  return streamCsv({
    sql: `SELECT kp.earned_on::text AS earned_on, u.name AS karigar, u.phone AS karigar_phone,
                 o.order_no, g.name AS garment, kp.amount,
                 CASE WHEN kp.paid_at IS NULL THEN 'unpaid' ELSE 'paid' END AS payout_status,
                 to_char(kp.paid_at AT TIME ZONE '${SHOP_TIME_ZONE}', 'YYYY-MM-DD HH24:MI') AS paid_at
            FROM karigar_payouts kp
            JOIN users u ON u.id = kp.karigar_id
            JOIN order_items oi ON oi.id = kp.order_item_id
            JOIN orders o ON o.id = oi.order_id
            JOIN garment_types g ON g.code = oi.garment_code
           WHERE kp.earned_on BETWEEN $1::date AND $2::date
           ORDER BY u.name, kp.earned_on, kp.id`,
    params: [from, to],
    columns: [
      { key: 'earned_on', header: 'Earned on' },
      { key: 'karigar', header: 'Karigar' },
      { key: 'karigar_phone', header: 'Karigar phone' },
      { key: 'order_no', header: 'Order' },
      { key: 'garment', header: 'Garment' },
      { key: 'amount', header: 'Amount (Rs)' },
      { key: 'payout_status', header: 'Status' },
      { key: 'paid_at', header: 'Paid at' },
    ],
    filename: `karigar-payouts-${month}.csv`,
  });
}

/** GET /api/reports/orders/export?from=&to=&by= : orders booked (or due) in the range. */
export function exportOrdersCsv(from: string, to: string, by: 'booked' | 'due'): Promise<Response> {
  return streamCsv({
    sql: `SELECT o.order_no, o.booked_on::text AS booked_on, o.due_date::text AS due_date, o.status,
                 u.name AS customer, u.phone AS customer_phone,
                 (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS pieces,
                 (SELECT string_agg(g.name, '; ' ORDER BY oi.id)
                    FROM order_items oi JOIN garment_types g ON g.code = oi.garment_code
                   WHERE oi.order_id = o.id) AS garments,
                 o.total, p.paid,
                 CASE WHEN o.status = 'cancelled' THEN 0 ELSE GREATEST(0, o.total - p.paid) END AS balance,
                 to_char(o.delivered_at AT TIME ZONE '${SHOP_TIME_ZONE}', 'YYYY-MM-DD HH24:MI') AS delivered_at
            FROM orders o
            JOIN users u ON u.id = o.customer_id
           CROSS JOIN LATERAL (
                 SELECT COALESCE(sum(amount), 0)::bigint AS paid FROM payments WHERE order_id = o.id
           ) p
           WHERE (CASE WHEN $3::text = 'due' THEN o.due_date ELSE o.booked_on END) BETWEEN $1::date AND $2::date
           ORDER BY (CASE WHEN $3::text = 'due' THEN o.due_date ELSE o.booked_on END), o.id`,
    params: [from, to, by],
    columns: [
      { key: 'order_no', header: 'Order' },
      { key: 'booked_on', header: 'Booked on' },
      { key: 'due_date', header: 'Due date' },
      { key: 'status', header: 'Status' },
      { key: 'customer', header: 'Customer' },
      { key: 'customer_phone', header: 'Phone' },
      { key: 'pieces', header: 'Pieces' },
      { key: 'garments', header: 'Garments' },
      { key: 'total', header: 'Total (Rs)' },
      { key: 'paid', header: 'Paid (Rs)' },
      { key: 'balance', header: 'Balance (Rs)' },
      { key: 'delivered_at', header: 'Delivered at' },
    ],
    filename: `orders-${by}-${from}-to-${to}.csv`,
  });
}

// ---------------------------------------------------------------------------
// Customer "My orders"
// ---------------------------------------------------------------------------

/**
 * A customer's own orders: open ones first (soonest due), then delivered and
 * cancelled ones (newest first), each with its pieces and money position.
 */
export async function listCustomerOrders(customerId: number): Promise<CustomerOrder[]> {
  const { rows } = await db.query<{
    id: number;
    order_no: string;
    booked_on: string;
    due_date: string;
    status: string;
    total: number;
    paid: number;
    delivered_on: string | null;
    items: CustomerOrderItem[];
  }>(
    `SELECT o.id, o.order_no, o.booked_on, o.due_date, o.status, o.total,
            ${localDate('o.delivered_at')}::text AS delivered_on,
            COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id), 0)::bigint AS paid,
            COALESCE((
              SELECT json_agg(json_build_object('id', oi.id, 'garmentName', g.name, 'status', oi.status, 'price', oi.price)
                              ORDER BY oi.id)
                FROM order_items oi JOIN garment_types g ON g.code = oi.garment_code
               WHERE oi.order_id = o.id
            ), '[]'::json) AS items
       FROM orders o
      WHERE o.customer_id = $1
      ORDER BY (o.status IN ('delivered', 'cancelled')),
               CASE WHEN o.status IN ('delivered', 'cancelled') THEN NULL ELSE o.due_date END,
               o.due_date DESC, o.id DESC
      LIMIT ${CUSTOMER_ORDERS_LIMIT}`,
    [customerId],
  );

  return rows.map((r) => ({
    id: r.id,
    orderNo: r.order_no,
    bookedOn: r.booked_on,
    dueDate: r.due_date,
    status: r.status,
    total: r.total,
    paid: r.paid,
    balance: r.status === 'cancelled' ? 0 : Math.max(0, r.total - r.paid),
    deliveredAt: r.delivered_on,
    items: r.items,
  }));
}
