// dashboard service [A]
//
// Everything the owner's home page shows, in one call. Used by GET
// /api/dashboard and directly by the owner dashboard (Server Component).
//
//   counts            open orders per status, the ones due after today, and
//                     deliveries in the last 30 days
//   dueToday          due today and not ready yet (still to finish today)
//   overdue           past the due date and not ready yet
//   readyNotCollected ready, waiting for the customer (with balance due)
//   inProgress        the next orders to finish after today, soonest due first
//                     (late and due today have their own lists)
//   load              the next 7 days: pieces booked vs capacity, closed days
//
// "Today" is Asia/Karachi (SQL_TODAY), not Neon's UTC.

import 'server-only';
import { db, SHOP_TIME_ZONE, SQL_TODAY } from '@/server/db';

const IN_PROGRESS = `('booked', 'cutting', 'stitching', 'alteration_requested')`;
const LIST_LIMIT = 50;
const IN_PROGRESS_LIMIT = 3;

export interface DashboardOrder {
  id: number;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  dueDate: string;
  status: string;
  pieces: number;
  /** "Kurta, 2 × Ladies' Suit" */
  garments: string;
  total: number;
  paid: number;
  balance: number;
  /** Days past the due date (overdue list) */
  daysLate: number;
  /** Days since the last piece became ready (ready list) */
  daysWaiting: number | null;
}

export interface DayLoad {
  date: string;
  capacity: number;
  booked: number;
  closed: boolean;
  closedReason: string | null;
}

export interface DashboardCounts {
  booked: number;
  cutting: number;
  stitching: number;
  alterationRequested: number;
  ready: number;
  /** Not ready yet and due after today: all of them, inProgress lists only the first */
  comingUp: number;
  delivered30d: number;
}

export interface Dashboard {
  today: string;
  counts: DashboardCounts;
  dueToday: DashboardOrder[];
  overdue: DashboardOrder[];
  readyNotCollected: DashboardOrder[];
  inProgress: DashboardOrder[];
  load: DayLoad[];
}

interface OrderRow {
  id: number;
  order_no: string;
  customer_name: string;
  customer_phone: string;
  due_date: string;
  status: string;
  pieces: number;
  garments: string | null;
  total: number;
  paid: number;
  days_late: number;
  days_waiting: number | null;
}

function toOrder(r: OrderRow): DashboardOrder {
  return {
    id: r.id,
    orderNo: r.order_no,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    dueDate: r.due_date,
    status: r.status,
    pieces: r.pieces,
    garments: r.garments ?? '',
    total: r.total,
    paid: r.paid,
    balance: Math.max(0, r.total - r.paid),
    daysLate: r.days_late,
    daysWaiting: r.days_waiting,
  };
}

/** Orders matching `where` (a constant SQL fragment, never user input). */
async function listOrders(where: string, orderBy: string, limit = LIST_LIMIT): Promise<DashboardOrder[]> {
  const { rows } = await db.query<OrderRow>(
    `SELECT o.id, o.order_no, u.name AS customer_name, u.phone AS customer_phone,
            o.due_date, o.status, o.total,
            (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS pieces,
            (SELECT string_agg(CASE WHEN g.n > 1 THEN g.n || ' × ' || g.name ELSE g.name END, ', ' ORDER BY g.first)
               FROM (SELECT gt.name, count(*) AS n, min(oi.id) AS first
                       FROM order_items oi JOIN garment_types gt ON gt.code = oi.garment_code
                      WHERE oi.order_id = o.id
                      GROUP BY gt.name) g) AS garments,
            COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid,
            GREATEST(0, ${SQL_TODAY} - o.due_date) AS days_late,
            (SELECT ${SQL_TODAY} - (max(oi.ready_at) AT TIME ZONE '${SHOP_TIME_ZONE}')::date
               FROM order_items oi WHERE oi.order_id = o.id) AS days_waiting
       FROM orders o
       JOIN users u ON u.id = o.customer_id
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT ${limit}`,
  );
  return rows.map(toOrder);
}

async function getCounts(): Promise<DashboardCounts> {
  const { rows } = await db.query<Record<string, number>>(
    `SELECT count(*) FILTER (WHERE status = 'booked') AS booked,
            count(*) FILTER (WHERE status = 'cutting') AS cutting,
            count(*) FILTER (WHERE status = 'stitching') AS stitching,
            count(*) FILTER (WHERE status = 'alteration_requested') AS alteration_requested,
            count(*) FILTER (WHERE status = 'ready') AS ready,
            count(*) FILTER (WHERE status IN ${IN_PROGRESS} AND due_date > ${SQL_TODAY}) AS coming_up,
            count(*) FILTER (WHERE status = 'delivered' AND delivered_at >= now() - interval '30 days') AS delivered_30d
       FROM orders`,
  );
  const r = rows[0] ?? {};
  return {
    booked: r.booked ?? 0,
    cutting: r.cutting ?? 0,
    stitching: r.stitching ?? 0,
    alterationRequested: r.alteration_requested ?? 0,
    ready: r.ready ?? 0,
    comingUp: r.coming_up ?? 0,
    delivered30d: r.delivered_30d ?? 0,
  };
}

async function getLoad(days: number): Promise<DayLoad[]> {
  const { rows } = await db.query<{
    date: string;
    capacity: number;
    booked: number;
    closed: boolean;
    closed_reason: string | null;
  }>(
    `SELECT d.date::text AS date,
            COALESCE(dc.capacity, s.daily_capacity, 0) AS capacity,
            COALESCE(dc.booked_pieces, 0) AS booked,
            cd.date IS NOT NULL AS closed,
            cd.reason AS closed_reason
       FROM generate_series(0, $1::int - 1) AS g(n)
      CROSS JOIN LATERAL (SELECT ${SQL_TODAY} + g.n AS date) d
       LEFT JOIN shop s ON s.id = 1
       LEFT JOIN day_capacity dc ON dc.date = d.date
       LEFT JOIN closed_dates cd ON cd.date = d.date
      ORDER BY d.date`,
    [days],
  );
  return rows.map((r) => ({
    date: r.date,
    capacity: r.capacity,
    booked: r.booked,
    closed: r.closed,
    closedReason: r.closed_reason,
  }));
}

export async function getDashboard(): Promise<Dashboard> {
  const [todayRows, counts, dueToday, overdue, readyNotCollected, inProgress, load] = await Promise.all([
    db.query<{ today: string }>(`SELECT ${SQL_TODAY}::text AS today`),
    getCounts(),
    listOrders(`o.due_date = ${SQL_TODAY} AND o.status IN ${IN_PROGRESS}`, 'o.id'),
    listOrders(`o.due_date < ${SQL_TODAY} AND o.status IN ${IN_PROGRESS}`, 'o.due_date, o.id'),
    listOrders(`o.status = 'ready'`, 'o.due_date, o.id'),
    listOrders(`o.due_date > ${SQL_TODAY} AND o.status IN ${IN_PROGRESS}`, 'o.due_date, o.id', IN_PROGRESS_LIMIT),
    getLoad(7),
  ]);
  return { today: todayRows.rows[0]!.today, counts, dueToday, overdue, readyNotCollected, inProgress, load };
}
