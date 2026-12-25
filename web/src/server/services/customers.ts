// customers service [B]
//
// Customer search, walk-in customers, customer detail and edits. Used by the
// /api/customers Route Handlers and, directly, by the owner customer pages
// (Server Components).
//
// Customers are rows in `users` with role = 'customer'. A walk-in customer is
// one the shop added: it has no password_hash until the customer is given a
// login. Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import { db } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import type {
  Customer,
  CustomerData,
  CustomerDetail,
  CustomerGroup,
  CustomerGroups,
  CustomerListItem,
  CustomerOrder,
  CustomerProfileSummary,
} from '@/lib/validators/customer';

const LIST_LIMIT = 50;
const ORDER_LIMIT = 50;

// ---------------------------------------------------------------------------
// Row types (snake_case, as Postgres returns them) and mappers to camelCase
// ---------------------------------------------------------------------------

interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  is_walk_in: boolean;
  is_active: boolean;
  created_at: Date;
}

interface CustomerListRow extends CustomerRow {
  order_count: number;
  balance_due: number;
}

interface CustomerGroupRow extends CustomerListRow {
  /** Customers in this row's group, and what they owe together: also the ones past the limit. */
  group_count: number;
  group_total: number;
}

const CUSTOMER_COLUMNS = `u.id, u.name, u.phone, (u.password_hash IS NULL) AS is_walk_in, u.is_active, u.created_at`;

const toCustomer = (r: CustomerRow): Customer => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  isWalkIn: r.is_walk_in,
  isActive: r.is_active,
  createdAt: r.created_at.toISOString(),
});

const toListItem = (r: CustomerListRow): CustomerListItem => ({ ...toCustomer(r), orderCount: r.order_count, balanceDue: r.balance_due });

/**
 * Money still owed on one order: total minus payments, never below zero.
 * Cancelled orders owe nothing. Cast to bigint so pg hands back a JS number
 * (a sum of bigints is NUMERIC, which pg returns as a string).
 * A constant SQL fragment, never user input.
 */
const ORDER_BALANCE = `(CASE WHEN o.status = 'cancelled' THEN 0
  ELSE GREATEST(0, o.total - COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id), 0)) END)::bigint`;

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

/** Escapes % _ and \ so they are matched literally inside LIKE. Also used by the order search. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * "+92 300-123" -> "0300123", so a phone typed any way still matches 03XXXXXXXXX.
 * Only a query that looks like a phone (digits, spaces, + - and brackets) is
 * matched against phones; "Ahmed 1" is a name search, not "every phone with a 1".
 */
export function phoneDigits(q: string): string {
  if (!/^[\d\s+()-]+$/.test(q)) return '';
  const digits = q.replace(/\D/g, '');
  return digits.startsWith('92') ? `0${digits.slice(2)}` : digits;
}

/** Customers matching a search ($1 to $4, see searchParams), with their order count and balance. */
const MATCHING_CUSTOMERS = `
  SELECT ${CUSTOMER_COLUMNS},
         (SELECT count(*) FROM orders o WHERE o.customer_id = u.id) AS order_count,
         COALESCE((SELECT sum(${ORDER_BALANCE}) FROM orders o WHERE o.customer_id = u.id), 0)::bigint AS balance_due
    FROM users u
   WHERE u.role = 'customer'
     AND ($1 = '' OR u.name ILIKE $2 OR ($3 <> '' AND u.phone LIKE $4))`;

function searchParams(q: string): string[] {
  const query = q.trim();
  const digits = phoneDigits(query);
  return [query, likePattern(query), digits, likePattern(digits)];
}

/**
 * Customers whose name or phone contains `q`, A-Z by name.
 * With an empty `q`, the newest customers come first.
 */
export async function searchCustomers(q: string): Promise<CustomerListItem[]> {
  const { rows } = await db.query<CustomerListRow>(
    `${MATCHING_CUSTOMERS}
      ORDER BY CASE WHEN $1 = '' THEN u.created_at END DESC, u.name, u.id
      LIMIT ${LIST_LIMIT}`,
    searchParams(q),
  );
  return rows.map(toListItem);
}

/**
 * The same search for the Customers page, in two groups: who owes money
 * (biggest balance first) and who doesn't (newest first). Each group lists at
 * most LIST_LIMIT customers; count and total cover all of them.
 */
export async function getCustomerGroups(q: string): Promise<CustomerGroups> {
  const { rows } = await db.query<CustomerGroupRow>(
    `WITH c AS (${MATCHING_CUSTOMERS}),
          ranked AS (
            SELECT c.*,
                   count(*) OVER (PARTITION BY c.balance_due > 0) AS group_count,
                   (sum(c.balance_due) OVER (PARTITION BY c.balance_due > 0))::bigint AS group_total,
                   row_number() OVER (PARTITION BY c.balance_due > 0 ORDER BY c.balance_due DESC, c.created_at DESC, c.id) AS place
              FROM c)
     SELECT * FROM ranked WHERE place <= ${LIST_LIMIT} ORDER BY place`,
    searchParams(q),
  );
  const group = (owes: boolean): CustomerGroup => {
    const mine = rows.filter((r) => r.balance_due > 0 === owes);
    return { count: mine[0]?.group_count ?? 0, total: mine[0]?.group_total ?? 0, customers: mine.map(toListItem) };
  };
  return { owing: group(true), settled: group(false) };
}

// ---------------------------------------------------------------------------
// Create, read, update
// ---------------------------------------------------------------------------

/** Throws 409 PHONE_TAKEN if another user already has this phone. */
async function assertPhoneFree(phone: string, exceptId?: number): Promise<void> {
  const { rows } = await db.query<{ id: number; role: string }>(
    'SELECT id, role FROM users WHERE phone = $1 AND id <> $2',
    [phone, exceptId ?? 0],
  );
  const other = rows[0];
  if (other) {
    // Tell the owner which customer has the number so they can open it.
    // Staff accounts are not named.
    throw AppError.conflict(
      'PHONE_TAKEN',
      'Another account already uses this phone number.',
      other.role === 'customer' ? { customerId: other.id } : undefined,
    );
  }
}

/** Adds a walk-in customer: name and phone only, no password. */
export async function createWalkInCustomer(input: CustomerData): Promise<Customer> {
  await assertPhoneFree(input.phone);
  // The UNIQUE(phone) constraint still guards the race where two requests
  // pass the check at once: withHandler() turns that 23505 into a 409.
  const { rows } = await db.query<CustomerRow>(
    `INSERT INTO users AS u (name, phone, password_hash, role)
     VALUES ($1, $2, NULL, 'customer')
     RETURNING ${CUSTOMER_COLUMNS}`,
    [input.name, input.phone],
  );
  return toCustomer(rows[0]!);
}

/** One customer, or 404. */
export async function getCustomer(id: number): Promise<Customer> {
  const { rows } = await db.query<CustomerRow>(
    `SELECT ${CUSTOMER_COLUMNS} FROM users u WHERE u.id = $1 AND u.role = 'customer'`,
    [id],
  );
  if (!rows[0]) throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  return toCustomer(rows[0]);
}

/** Changes the name and phone. 404 if not a customer, 409 if the phone is taken. */
export async function updateCustomer(id: number, input: CustomerData): Promise<Customer> {
  // Side by side (each trip to the database takes about 250 ms), but the
  // customer's 404 is still reported before the phone's 409.
  const phoneCheck = assertPhoneFree(input.phone, id);
  phoneCheck.catch(() => {}); // handled by the await below, unless the customer check throws first
  await getCustomer(id);
  await phoneCheck;
  const { rows } = await db.query<CustomerRow>(
    `UPDATE users AS u SET name = $1, phone = $2
      WHERE u.id = $3 AND u.role = 'customer'
      RETURNING ${CUSTOMER_COLUMNS}`,
    [input.name, input.phone, id],
  );
  if (!rows[0]) throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  return toCustomer(rows[0]);
}

// ---------------------------------------------------------------------------
// Detail: order history, total spent, balance due, measurement profiles
// ---------------------------------------------------------------------------

interface OrderRow {
  id: number;
  order_no: string;
  booked_on: string;
  due_date: string;
  status: string;
  pieces: number;
  total: number;
  paid: number;
  balance: number;
}

interface ProfileRow {
  id: number;
  garment_code: string;
  garment_name: string;
  label: string;
  taken_at: Date;
}

export async function getCustomerDetail(id: number): Promise<CustomerDetail> {
  // All at once: the database is far away (about 250 ms per trip), so waiting
  // for the customer first would add a whole trip. Unknown id: getCustomer 404s.
  const [customer, orders, totals, profiles] = await Promise.all([
    getCustomer(id),
    db.query<OrderRow>(
      `SELECT o.id, o.order_no, o.booked_on, o.due_date, o.status, o.total,
              (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS pieces,
              COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid,
              ${ORDER_BALANCE} AS balance
         FROM orders o
        WHERE o.customer_id = $1
        ORDER BY o.booked_on DESC, o.id DESC
        LIMIT ${ORDER_LIMIT}`,
      [id],
    ),
    // Totals over all orders, not only the ones listed above.
    db.query<{ order_count: number; total_spent: number; balance_due: number }>(
      `SELECT count(*) AS order_count,
              COALESCE((SELECT sum(p.amount) FROM payments p JOIN orders o2 ON o2.id = p.order_id
                         WHERE o2.customer_id = $1), 0) AS total_spent,
              COALESCE(sum(${ORDER_BALANCE}), 0)::bigint AS balance_due
         FROM orders o
        WHERE o.customer_id = $1`,
      [id],
    ),
    db.query<ProfileRow>(
      `SELECT mp.id, mp.garment_code, g.name AS garment_name, mp.label, mp.taken_at
         FROM measurement_profiles mp
         JOIN garment_types g ON g.code = mp.garment_code
        WHERE mp.customer_id = $1
        ORDER BY mp.taken_at DESC, mp.id DESC`,
      [id],
    ),
  ]);

  const t = totals.rows[0];
  return {
    ...customer,
    orderCount: t?.order_count ?? 0,
    totalSpent: t?.total_spent ?? 0,
    balanceDue: t?.balance_due ?? 0,
    orders: orders.rows.map(
      (r): CustomerOrder => ({
        id: r.id,
        orderNo: r.order_no,
        bookedOn: r.booked_on,
        dueDate: r.due_date,
        status: r.status,
        pieces: r.pieces,
        total: r.total,
        paid: r.paid,
        balance: r.balance,
      }),
    ),
    profiles: profiles.rows.map(
      (r): CustomerProfileSummary => ({
        id: r.id,
        garmentCode: r.garment_code,
        garmentName: r.garment_name,
        label: r.label,
        takenAt: r.taken_at.toISOString(),
      }),
    ),
  };
}
