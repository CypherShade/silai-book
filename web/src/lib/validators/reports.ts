// Zod: report query strings + report types [B]
//
// Shared by the /api/reports/* Route Handlers and the owner Reports page, so a
// query string means the same thing in both. Every field is optional: a
// missing value falls back to a sensible window around "today" in the shop's
// time zone (Asia/Karachi), never Neon's UTC.
// No server-only imports here: the chart components import the types.

import { z } from 'zod';
import { isoDateSchema } from '@/lib/validators/shop';
import { addDays, daysBetween } from '@/lib/validators/order';

/** Longest load window (a whole Eid season fits in three months). */
export const MAX_LOAD_DAYS = 92;
/** Longest revenue window. */
export const MAX_REVENUE_MONTHS = 24;
/** Longest date range for turnaround and the orders CSV. */
export const MAX_RANGE_DAYS = 366;

const SHOP_TIME_ZONE = 'Asia/Karachi';

/** Today as YYYY-MM-DD in the shop's time zone. `now` is for tests. */
export function shopToday(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIME_ZONE }).format(now);
}

/** '2026-12' -> '2027-01' (n may be negative). */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Months from `from` to `to`, both included ('2026-11', '2026-12' -> 2). */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number) as [number, number];
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  return (ty - fy) * 12 + (tm - fm) + 1;
}

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the format YYYY-MM');

/** '' and a missing value both mean "use the default". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal('').transform(() => undefined), schema]).optional();

// ---------------------------------------------------------------------------
// Query strings. Each schema is a function of "today" so defaults are
// computed per request and tests can pin the date.
// ---------------------------------------------------------------------------

/** GET /api/reports/load?from=&to=   default: today + the next 29 days */
export function loadQuerySchema(today = shopToday()) {
  return z
    .object({ from: optional(isoDateSchema), to: optional(isoDateSchema) })
    .transform((q) => {
      const from = q.from ?? today;
      return { from, to: q.to ?? addDays(from, 29) };
    })
    .refine((q) => q.to >= q.from, { path: ['to'], message: '"to" must be on or after "from"' })
    .refine((q) => daysBetween(q.from, q.to) < MAX_LOAD_DAYS, {
      path: ['to'],
      message: `Ask for at most ${MAX_LOAD_DAYS} days at a time`,
    });
}

/** GET /api/reports/payouts?month=  and  /payouts/export?month=   default: this month */
export function payoutsQuerySchema(today = shopToday()) {
  return z
    .object({ month: optional(monthSchema) })
    .transform((q) => ({ month: q.month ?? today.slice(0, 7) }));
}

/** GET /api/reports/revenue?from=YYYY-MM&to=YYYY-MM   default: the last 6 months */
export function revenueQuerySchema(today = shopToday()) {
  return z
    .object({ from: optional(monthSchema), to: optional(monthSchema) })
    .transform((q) => {
      const to = q.to ?? today.slice(0, 7);
      return { from: q.from ?? addMonths(to, -5), to };
    })
    .refine((q) => q.to >= q.from, { path: ['to'], message: '"to" must be on or after "from"' })
    .refine((q) => monthsBetween(q.from, q.to) <= MAX_REVENUE_MONTHS, {
      path: ['to'],
      message: `Ask for at most ${MAX_REVENUE_MONTHS} months at a time`,
    });
}

/**
 * GET /api/reports/turnaround?from=&to=   default: the last 90 days (by delivery date)
 * GET /api/reports/orders/export?from=&to=&by=booked|due   default: the last 30 days, by booking date
 */
export function rangeQuerySchema(today = shopToday(), defaultDays = 90) {
  return z
    .object({
      from: optional(isoDateSchema),
      to: optional(isoDateSchema),
      by: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['booked', 'due'], { error: 'by must be booked or due' }).optional()),
    })
    .transform((q) => {
      const to = q.to ?? today;
      return { from: q.from ?? addDays(to, -(defaultDays - 1)), to, by: q.by ?? ('booked' as const) };
    })
    .refine((q) => q.to >= q.from, { path: ['to'], message: '"to" must be on or after "from"' })
    .refine((q) => daysBetween(q.from, q.to) < MAX_RANGE_DAYS, {
      path: ['to'],
      message: `Ask for at most ${MAX_RANGE_DAYS} days at a time`,
    });
}

/** URLSearchParams -> plain object for the schemas above (last value wins). */
export function queryObject(params: URLSearchParams): Record<string, string> {
  return Object.fromEntries(params.entries());
}

// ---------------------------------------------------------------------------
// What the report API and the Reports page return (camelCase)
// ---------------------------------------------------------------------------

/** Eid-rush load: one row per due date. */
export interface LoadDay {
  date: string;
  capacity: number;
  /** Pieces booked for this due date (from day_capacity, the booking transaction's own counter). */
  booked: number;
  closed: boolean;
  closedReason: string | null;
}

export interface LoadReport {
  from: string;
  to: string;
  days: LoadDay[];
  totals: {
    booked: number;
    /** Capacity of the open days only. */
    capacity: number;
    /** Open days with no room left. */
    fullDays: number;
    /** Open days at 80% or more. */
    nearlyFullDays: number;
    /** Busiest day, or null if nothing is booked. */
    peak: { date: string; booked: number; capacity: number } | null;
  };
}

export interface KarigarPayout {
  karigarId: number;
  name: string;
  phone: string;
  pieces: number;
  amount: number;
  paid: number;
  unpaid: number;
}

export interface PayoutsReport {
  month: string;
  karigars: KarigarPayout[];
  totals: { pieces: number; amount: number; paid: number; unpaid: number };
}

export interface RevenueMonth {
  month: string;
  /** Money received (all payments) in this month. */
  received: number;
  advance: number;
  balance: number;
  other: number;
  /** Value of the orders booked this month (cancelled orders left out). */
  booked: number;
  orders: number;
}

export interface OutstandingOrder {
  id: number;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  dueDate: string;
  status: string;
  total: number;
  paid: number;
  balance: number;
}

export interface RevenueReport {
  from: string;
  to: string;
  months: RevenueMonth[];
  totals: { received: number; booked: number; orders: number };
  /** Every open order (not cancelled) that still owes money, today. */
  outstanding: { total: number; count: number; orders: OutstandingOrder[] };
}

export interface GarmentTurnaround {
  garmentCode: string;
  garmentName: string;
  /** Pieces in orders delivered in the range. */
  pieces: number;
  /** Average days from booking to the piece being ready (null if no ready time). */
  avgDaysToReady: number | null;
  /** Average days from booking to delivery. */
  avgDaysToDeliver: number;
  /** Pieces whose order was delivered on or before its due date. */
  onTime: number;
  onTimePct: number;
}

export interface TurnaroundReport {
  from: string;
  to: string;
  garments: GarmentTurnaround[];
  totals: { pieces: number; onTime: number; onTimePct: number; avgDaysToDeliver: number | null };
}

/** Customer "My orders": one order with its pieces. */
export interface CustomerOrderItem {
  id: number;
  garmentName: string;
  status: string;
  price: number;
}

export interface CustomerOrder {
  id: number;
  orderNo: string;
  bookedOn: string;
  dueDate: string;
  status: string;
  total: number;
  paid: number;
  balance: number;
  deliveredAt: string | null;
  items: CustomerOrderItem[];
}
