// booking service [B]
//
// Order booking: the capacity-checked booking transaction, Idempotency-Key
// replays, order numbers, the advance payment, the capacity calendar, the
// order list and one order. Used by the /api/orders, /api/orders/:id and
// /api/capacity Route Handlers and,
// directly, by the New Order page (Server Component).
//
// The booking transaction (the main ACID demo, see the README):
//
//   BEGIN
//   INSERT INTO day_capacity ... ON CONFLICT (date) DO NOTHING   -- first booking for that day
//   SELECT ... FROM day_capacity WHERE date = $1 FOR UPDATE      -- row lock: bookings for one day queue here
//   closed date? -> 409 DAY_CLOSED      booked + pieces > capacity? -> 409 DAY_FULL   (ROLLBACK)
//   UPDATE day_capacity SET booked_pieces = booked_pieces + $2
//   INSERT orders (order_no from order_no_seq: SB-1001, SB-1002 ...) + order_items + history + advance payment
//   COMMIT
//
// Two people booking the last slot at the same moment: the second request
// waits on the row lock, then sees the day is full and gets 409. The
// day_capacity_bounds CHECK (booked_pieces <= capacity) backs this up.
//
// releaseCapacity(client, dueDate, pieces) gives the pieces back when an
// order is cancelled (Tehreem's workflow calls it inside her transaction).
// Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import type { PoolClient } from 'pg';
import { db, SQL_TODAY, withTransaction, type Queryable } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import { likePattern, phoneDigits } from '@/server/services/customers';
import {
  orderTotal,
  type BookedOrder,
  type CapacityRange,
  type CreateOrderData,
  type DayCapacity,
  type KarigarOrder,
  type OrderItemSummary,
  type OrderListItem,
  type OrderListQuery,
  type OrderPiece,
  type OrderSummary,
  type PaymentMethod,
  MAX_DAYS_AHEAD,
} from '@/lib/validators/order';
import type { SessionUser } from '@/lib/validators/auth';

const LIST_LIMIT = 100;

/** Unique index on orders.idempotency_key (node-pg-migrate's default name). */
const IDEMPOTENCY_CONSTRAINT = 'orders_idempotency_key_key';

// ---------------------------------------------------------------------------
// Capacity
// ---------------------------------------------------------------------------

interface DayRow {
  date: string;
  capacity: number;
  booked: number;
  closed: boolean;
  closed_reason: string | null;
  past: boolean;
}

/**
 * Remaining pieces per due date from `from` to `to` (inclusive).
 * Days nobody has booked yet have no day_capacity row: they show the shop's
 * current daily capacity, which is what the first booking will copy.
 */
export async function getCapacity(from: string, to: string): Promise<CapacityRange> {
  const { rows } = await db.query<DayRow & { today: string }>(
    `SELECT d::date::text AS date,
            COALESCE(dc.capacity, s.daily_capacity, 0) AS capacity,
            COALESCE(dc.booked_pieces, 0) AS booked,
            (cd.date IS NOT NULL) AS closed,
            cd.reason AS closed_reason,
            (d::date < ${SQL_TODAY}) AS past,
            ${SQL_TODAY}::text AS today
       FROM generate_series($1::date, $2::date, interval '1 day') AS d
       LEFT JOIN shop s ON s.id = 1
       LEFT JOIN day_capacity dc ON dc.date = d::date
       LEFT JOIN closed_dates cd ON cd.date = d::date
      ORDER BY d`,
    [from, to],
  );
  const today = rows[0]?.today ?? (await db.query<{ today: string }>(`SELECT ${SQL_TODAY}::text AS today`)).rows[0]!.today;
  return { today, days: rows.map(toDay) };
}

function toDay(r: DayRow): DayCapacity {
  return {
    date: r.date,
    capacity: r.capacity,
    booked: r.booked,
    remaining: r.closed || r.past ? 0 : Math.max(0, r.capacity - r.booked),
    closed: r.closed,
    closedReason: r.closed_reason,
    past: r.past,
  };
}

/**
 * Locks the day's capacity row (creating it on the first booking) and adds
 * `pieces` to it. Must run inside a transaction: the FOR UPDATE lock is held
 * until COMMIT, so concurrent bookings for the same day queue up here.
 * 409 DAY_CLOSED | 409 DAY_FULL (details: date, capacity, booked, remaining, requested)
 */
export async function reserveCapacity(client: PoolClient, dueDate: string, pieces: number): Promise<void> {
  await client.query(
    `INSERT INTO day_capacity (date, capacity, booked_pieces)
     VALUES ($1, COALESCE((SELECT daily_capacity FROM shop WHERE id = 1), 0), 0)
     ON CONFLICT (date) DO NOTHING`,
    [dueDate],
  );
  const { rows } = await client.query<{ capacity: number; booked_pieces: number }>(
    'SELECT capacity, booked_pieces FROM day_capacity WHERE date = $1 FOR UPDATE',
    [dueDate],
  );
  const day = rows[0]!;

  // Checked after taking the lock: addClosedDate() takes the same lock, so a
  // closure and a booking on one day can't both win.
  const { rows: closed } = await client.query<{ reason: string | null }>(
    'SELECT reason FROM closed_dates WHERE date = $1',
    [dueDate],
  );
  if (closed[0]) {
    throw AppError.conflict(
      'DAY_CLOSED',
      `The shop is closed on ${dueDate}${closed[0].reason ? ` (${closed[0].reason})` : ''}. Pick another due date.`,
      { date: dueDate },
    );
  }

  const remaining = Math.max(0, day.capacity - day.booked_pieces);
  if (pieces > remaining) {
    throw AppError.conflict(
      'DAY_FULL',
      remaining === 0
        ? `${dueDate} is fully booked. Pick another due date.`
        : `Only ${remaining} piece${remaining === 1 ? '' : 's'} left on ${dueDate}, and this order has ${pieces}.`,
      { date: dueDate, capacity: day.capacity, booked: day.booked_pieces, remaining, requested: pieces },
    );
  }

  await client.query('UPDATE day_capacity SET booked_pieces = booked_pieces + $2 WHERE date = $1', [dueDate, pieces]);
}

/**
 * Gives `pieces` back to a due date, e.g. when an order is cancelled.
 * Pass the transaction's client so the release commits or rolls back with the
 * cancellation. Never goes below zero. Returns the day's booked pieces after
 * the release (0 if the day has no capacity row).
 *
 *   await withTransaction(async (tx) => {
 *     ... mark the order cancelled ...
 *     await releaseCapacity(tx, order.dueDate, pieces);
 *   });
 */
export async function releaseCapacity(client: Queryable, dueDate: string, pieces: number): Promise<number> {
  if (!Number.isInteger(pieces) || pieces < 0) {
    throw new RangeError(`releaseCapacity: pieces must be a whole number >= 0, got ${pieces}`);
  }
  if (pieces === 0) return 0;
  const { rows } = await client.query<{ booked_pieces: number }>(
    `UPDATE day_capacity
        SET booked_pieces = GREATEST(0, booked_pieces - $2)
      WHERE date = $1
      RETURNING booked_pieces`,
    [dueDate, pieces],
  );
  return rows[0]?.booked_pieces ?? 0;
}

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

export interface CreateOrderResult {
  order: BookedOrder;
  /** True when this Idempotency-Key already booked the order: nothing new was written. */
  replayed: boolean;
}

interface GarmentRow {
  code: string;
  name: string;
  is_active: boolean;
  karigar_rate: number;
}

interface ProfileRow {
  id: number;
  customer_id: number;
  garment_code: string;
  measurements: Record<string, number>;
}

/**
 * Books an order in one transaction.
 *
 * Idempotency: the same key always means the same order. A retry (lost
 * response, double click) returns the order the key already booked, with
 * replayed = true, and books nothing. Reusing a key for a different order is
 * refused with 422 IDEMPOTENCY_KEY_REUSED.
 *
 * 400 due date in the past / too far, unknown garment, profile of another
 *     customer or garment | 404 customer | 409 DAY_FULL, DAY_CLOSED
 * 422 GARMENT_INACTIVE, CUSTOMER_INACTIVE, IDEMPOTENCY_KEY_REUSED
 */
export async function createOrder(
  input: CreateOrderData,
  user: SessionUser,
  idempotencyKey: string,
): Promise<CreateOrderResult> {
  const checks = checkBooking(input);
  checks.catch(() => {}); // its error is thrown by the await below, after the replay check
  const existing = await findByIdempotencyKey(idempotencyKey);
  if (existing) return { order: checkReplay(existing, input), replayed: true };
  const data = await checks;

  let orderId: number;
  try {
    orderId = await withTransaction((tx) => bookInTransaction(tx, input, data, user, idempotencyKey));
  } catch (err) {
    // Two requests with the same key at the same moment: both missed the
    // lookup above. The second one then either hit the UNIQUE index, or (if
    // the first took the day's last slot) waited on the row lock and saw the
    // day full. Either way the first one booked the order: replay it.
    if (isPgUniqueViolation(err, IDEMPOTENCY_CONSTRAINT) || (err instanceof AppError && err.status === 409)) {
      const winner = await findByIdempotencyKey(idempotencyKey);
      if (winner) return { order: checkReplay(winner, input), replayed: true };
    }
    throw err;
  }
  return { order: await getBookedOrder(orderId), replayed: false };
}

interface BookingData {
  garments: GarmentRow[];
  profiles: ProfileRow[];
}

/**
 * The reads a booking needs, before its transaction: they lock nothing, so
 * they don't belong inside it. All sent at once, because every trip to the
 * database takes about a third of a second.
 * Await the replay lookup first: a retry must get its order back even if, say,
 * the due date has passed since.
 */
async function checkBooking(input: CreateOrderData): Promise<BookingData> {
  const codes = [...new Set(input.items.map((i) => i.garmentCode))];
  const profileIds = [...new Set(input.items.flatMap((i) => (i.profileId ? [i.profileId] : [])))];

  const [{ rows: customers }, { rows: dates }, { rows: garments }, { rows: profiles }] = await Promise.all([
    db.query<{ id: number; is_active: boolean }>(
      `SELECT id, is_active FROM users WHERE id = $1 AND role = 'customer'`,
      [input.customerId],
    ),
    db.query<{ past: boolean; too_far: boolean }>(
      `SELECT $1::date < ${SQL_TODAY} AS past, $1::date > ${SQL_TODAY} + $2::int AS too_far`,
      [input.dueDate, MAX_DAYS_AHEAD],
    ),
    db.query<GarmentRow>(
      'SELECT code, name, is_active, karigar_rate FROM garment_types WHERE code = ANY($1::text[])',
      [codes],
    ),
    profileIds.length
      ? db.query<ProfileRow>(
          'SELECT id, customer_id, garment_code, measurements FROM measurement_profiles WHERE id = ANY($1::int[])',
          [profileIds],
        )
      : { rows: [] as ProfileRow[] },
  ]);

  // 1. Customer
  if (!customers[0]) throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  if (!customers[0].is_active) {
    throw AppError.unprocessable('CUSTOMER_INACTIVE', 'This customer account is disabled');
  }

  // 2. Due date: today or later (shop time zone), and not absurdly far ahead
  if (dates[0]!.past) {
    throw AppError.badRequest('The due date is in the past', [{ path: 'dueDate', message: 'Pick today or a later date' }]);
  }
  if (dates[0]!.too_far) {
    throw AppError.badRequest('The due date is too far ahead', [
      { path: 'dueDate', message: `Pick a date within ${MAX_DAYS_AHEAD} days` },
    ]);
  }

  // 3. Garments (prices come from the form; karigar rates are copied from Settings)
  const garmentByCode = new Map(garments.map((g) => [g.code, g]));
  input.items.forEach((item, i) => {
    const g = garmentByCode.get(item.garmentCode);
    if (!g) {
      throw AppError.badRequest('Unknown garment type', [{ path: `items.${i}.garmentCode`, message: 'Unknown garment type' }], 'UNKNOWN_GARMENT');
    }
    if (!g.is_active) throw AppError.unprocessable('GARMENT_INACTIVE', `${g.name} is switched off in Settings`);
  });

  // 4. Profiles: must be this customer's and for the same garment; measurements are copied
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  input.items.forEach((item, i) => {
    if (!item.profileId) return;
    const p = profileById.get(item.profileId);
    if (!p || p.customer_id !== input.customerId) {
      throw AppError.badRequest("That measurement profile isn't this customer's", [
        { path: `items.${i}.profileId`, message: "Not this customer's profile" },
      ]);
    }
    if (p.garment_code !== item.garmentCode) {
      throw AppError.badRequest('That measurement profile is for another garment', [
        { path: `items.${i}.profileId`, message: 'Profile is for another garment' },
      ]);
    }
  });

  return { garments, profiles };
}

async function bookInTransaction(
  tx: PoolClient,
  input: CreateOrderData,
  { garments, profiles }: BookingData,
  user: SessionUser,
  idempotencyKey: string,
): Promise<number> {
  const garmentByCode = new Map(garments.map((g) => [g.code, g]));
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  // 5. Capacity: lock the day row, check, add the pieces (409 rolls everything back)
  await reserveCapacity(tx, input.dueDate, input.items.length);

  // 6. Order, items, history and advance, in one statement (one trip instead of four).
  // order_no comes from the column default: 'SB-' || nextval('order_no_seq').
  // Items: one row per piece (arrays + unnest). History: the order starts as Booked.
  // Advance: no row when the amount is 0.
  const { rows: orders } = await tx.query<{ id: number }>(
    `WITH new_order AS (
       INSERT INTO orders (customer_id, booked_on, due_date, total, notes, idempotency_key, created_by)
       VALUES ($1, ${SQL_TODAY}, $2, $3, $4, $5, $6)
       RETURNING id
     ), new_items AS (
       INSERT INTO order_items (order_id, garment_code, profile_id, measurements, price, karigar_rate, design_notes)
       SELECT o.id, t.garment_code, t.profile_id, t.measurements, t.price, t.karigar_rate, t.design_notes
         FROM new_order o
        CROSS JOIN unnest($7::text[], $8::int[], $9::jsonb[], $10::int[], $11::int[], $12::text[])
              WITH ORDINALITY AS t(garment_code, profile_id, measurements, price, karigar_rate, design_notes, n)
        ORDER BY t.n
     ), new_history AS (
       INSERT INTO order_status_history (order_id, order_item_id, from_status, to_status, changed_by, note)
       SELECT id, NULL, NULL, 'booked', $6::int, 'Order booked' FROM new_order
     ), new_advance AS (
       INSERT INTO payments (order_id, amount, method, kind, received_by)
       SELECT id, $13::int, $14::text, 'advance', $6::int FROM new_order WHERE $13::int > 0
     )
     SELECT id FROM new_order`,
    [
      input.customerId,
      input.dueDate,
      orderTotal(input.items),
      input.notes,
      idempotencyKey,
      user.id,
      input.items.map((i) => i.garmentCode),
      input.items.map((i) => i.profileId),
      input.items.map((i) => JSON.stringify(i.profileId ? (profileById.get(i.profileId)?.measurements ?? {}) : {})),
      input.items.map((i) => i.price),
      input.items.map((i) => garmentByCode.get(i.garmentCode)!.karigar_rate),
      input.items.map((i) => i.fabricNote),
      input.advance.amount,
      input.advance.method,
    ],
  );
  return orders[0]!.id;
}

function isPgUniqueViolation(err: unknown, constraint: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === '23505' &&
    (err as { constraint?: unknown }).constraint === constraint
  );
}

/**
 * A replay must be the same order: same customer, due date, pieces and total.
 * Anything else means the client reused a key for a new order by mistake.
 */
/** Garments and prices in a fixed order, so two orders can be compared. */
function pieceList(items: { garmentCode: string; price: number }[]): string {
  return items.map((i) => `${i.garmentCode} ${i.price}`).sort().join();
}

function checkReplay(order: BookedOrder, input: CreateOrderData): BookedOrder {
  const same =
    order.customer.id === input.customerId &&
    order.dueDate === input.dueDate &&
    order.pieces === input.items.length &&
    order.total === orderTotal(input.items) &&
    pieceList(order.items) === pieceList(input.items);
  if (!same) {
    throw AppError.unprocessable(
      'IDEMPOTENCY_KEY_REUSED',
      'This Idempotency-Key was already used for a different order. Send a new key for a new order.',
      { orderId: order.id, orderNo: order.orderNo },
    );
  }
  return order;
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

interface SummaryRow {
  id: number;
  order_no: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  booked_on: string;
  due_date: string;
  status: string;
  pieces: number;
  total: number;
  paid: number;
  notes: string | null;
  created_at: Date;
}

/** Constant SQL, never user input. paid/pieces are cast to bigint so pg returns JS numbers. */
const SUMMARY_SELECT = `
  SELECT o.id, o.order_no, o.customer_id, u.name AS customer_name, u.phone AS customer_phone,
         o.booked_on, o.due_date, o.status, o.total, o.notes, o.created_at,
         (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS pieces,
         COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id), 0)::bigint AS paid
    FROM orders o
    JOIN users u ON u.id = o.customer_id`;

function toSummary(r: SummaryRow): OrderSummary {
  return {
    id: r.id,
    orderNo: r.order_no,
    customer: { id: r.customer_id, name: r.customer_name, phone: r.customer_phone },
    bookedOn: r.booked_on,
    dueDate: r.due_date,
    status: r.status,
    pieces: r.pieces,
    total: r.total,
    paid: r.paid,
    balance: r.status === 'cancelled' ? 0 : Math.max(0, r.total - r.paid),
    notes: r.notes,
    createdAt: r.created_at.toISOString(),
  };
}

interface PieceRow {
  id: number;
  garment_code: string;
  garment_name: string;
  status: string;
  design_notes: string | null;
  karigar_id: number | null;
  karigar_name: string | null;
}

function toPiece(r: PieceRow): OrderPiece {
  return {
    id: r.id,
    garmentCode: r.garment_code,
    garmentName: r.garment_name,
    status: r.status,
    fabricNote: r.design_notes,
    karigar: r.karigar_id === null ? null : { id: r.karigar_id, name: r.karigar_name ?? '' },
  };
}

async function findByIdempotencyKey(key: string): Promise<BookedOrder | null> {
  const { rows } = await db.query<{ id: number }>('SELECT id FROM orders WHERE idempotency_key = $1', [key]);
  return rows[0] ? getBookedOrder(rows[0].id) : null;
}

/** An order with its items and advance, as POST /api/orders returns it. 404 if missing. */
export async function getBookedOrder(id: number): Promise<BookedOrder> {
  const [{ rows: orders }, { rows: items }, { rows: advances }] = await Promise.all([
    db.query<SummaryRow>(`${SUMMARY_SELECT} WHERE o.id = $1`, [id]),
    db.query<
      PieceRow & {
        profile_id: number | null;
        profile_label: string | null;
        measurements: Record<string, number>;
        price: number;
      }
    >(
      `SELECT oi.id, oi.garment_code, g.name AS garment_name, oi.profile_id, mp.label AS profile_label,
              oi.measurements, oi.price, oi.design_notes, oi.status, oi.karigar_id, k.name AS karigar_name
         FROM order_items oi
         JOIN garment_types g ON g.code = oi.garment_code
         LEFT JOIN measurement_profiles mp ON mp.id = oi.profile_id
         LEFT JOIN users k ON k.id = oi.karigar_id
        WHERE oi.order_id = $1
        ORDER BY oi.id`,
      [id],
    ),
    db.query<{ amount: number; method: PaymentMethod }>(
      `SELECT amount, method FROM payments WHERE order_id = $1 AND kind = 'advance' ORDER BY id LIMIT 1`,
      [id],
    ),
  ]);
  if (!orders[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return {
    ...toSummary(orders[0]),
    items: items.map(
      (r): OrderItemSummary => ({
        ...toPiece(r),
        profileId: r.profile_id,
        profileLabel: r.profile_label,
        measurements: r.measurements,
        price: r.price,
      }),
    ),
    advance: advances[0] ? { amount: advances[0].amount, method: advances[0].method } : null,
  };
}

/**
 * The secret in the slip's QR link. Kept out of BookedOrder, so it is only ever
 * printed on the slip and never part of an API answer.
 */
export async function getStatusToken(orderId: number): Promise<string> {
  const { rows } = await db.query<{ status_token: string }>('SELECT status_token FROM orders WHERE id = $1', [orderId]);
  if (!rows[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
  return rows[0].status_token;
}

/**
 * GET /api/orders/:id. The owner sees any order and a customer their own. A
 * karigar must have a piece in it, and gets only their pieces, without money
 * or the customer's phone. 403 otherwise, 404 if the order doesn't exist.
 */
export async function getOrder(id: number, user: SessionUser): Promise<BookedOrder | KarigarOrder> {
  const order = await getBookedOrder(id);
  if (user.role === 'owner') return order;
  if (user.role === 'customer') {
    if (order.customer.id !== user.id) throw AppError.forbidden();
    return order;
  }
  const own = order.items.filter((i) => i.karigar?.id === user.id);
  if (own.length === 0) throw AppError.forbidden();
  return {
    id: order.id,
    orderNo: order.orderNo,
    customer: { name: order.customer.name },
    bookedOn: order.bookedOn,
    dueDate: order.dueDate,
    status: order.status,
    notes: order.notes,
    // Listed field by field, so a money field added later can't slip through.
    items: own.map((i) => ({
      id: i.id,
      garmentCode: i.garmentCode,
      garmentName: i.garmentName,
      status: i.status,
      fabricNote: i.fabricNote,
      karigar: i.karigar,
      profileId: i.profileId,
      profileLabel: i.profileLabel,
      measurements: i.measurements,
    })),
  };
}

/** "sb1008" and "SB 1008" -> "SB-1008", the way order numbers are stored. */
function orderNoQuery(q: string): string {
  return q.replace(/^sb[\s-]*(?=\d)/i, 'SB-');
}

/**
 * GET /api/orders. The owner sees every order and can filter by status, due
 * date and karigar, and search by part of an order number or phone; a customer
 * only ever sees their own (filters still apply). Each order carries its
 * pieces. Soonest due first, at most 100.
 */
export async function listOrders(filters: OrderListQuery, user: SessionUser): Promise<OrderListItem[]> {
  const customerId = user.role === 'customer' ? user.id : null;
  const digits = phoneDigits(filters.search);
  // Orders and their pieces in one query: a second query would add another trip
  // to the database, and the board sends this request once per column.
  const { rows } = await db.query<SummaryRow & { items: PieceRow[] }>(
    `SELECT l.*,
            COALESCE((SELECT json_agg(json_build_object(
                               'id', oi.id, 'garment_code', oi.garment_code, 'garment_name', g.name,
                               'status', oi.status, 'design_notes', oi.design_notes,
                               'karigar_id', oi.karigar_id, 'karigar_name', k.name) ORDER BY oi.id)
                        FROM order_items oi
                        JOIN garment_types g ON g.code = oi.garment_code
                        LEFT JOIN users k ON k.id = oi.karigar_id
                       WHERE oi.order_id = l.id), '[]'::json) AS items
       FROM (${SUMMARY_SELECT}
              WHERE ($1::int IS NULL OR o.customer_id = $1)
                AND ($2 = '' OR o.status = $2)
                AND ($3 = '' OR o.due_date = $3::date)
                AND ($4::int IS NULL OR EXISTS (SELECT 1 FROM order_items k WHERE k.order_id = o.id AND k.karigar_id = $4))
                AND ($5 = '' OR o.order_no ILIKE $6 OR ($7 <> '' AND u.phone LIKE $8))
              ORDER BY o.due_date, o.id
              LIMIT ${LIST_LIMIT}) l
      ORDER BY l.due_date, l.id`,
    [
      customerId,
      filters.status,
      filters.due,
      filters.karigar === '' ? null : filters.karigar,
      filters.search,
      likePattern(orderNoQuery(filters.search)),
      digits,
      likePattern(digits),
    ],
  );
  return rows.map((r) => ({ ...toSummary(r), items: r.items.map(toPiece) }));
}
