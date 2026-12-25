// Zod: order booking + payments [B]
//
// Shared by the New Order form (React Hook Form + zodResolver, useFieldArray
// for the items) and the /api/orders and /api/capacity Route Handlers, so the
// browser and the server apply exactly the same rules. Also holds the types
// the booking API returns.
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';
import { MAX_ID } from '@/lib/validators/id';
import { garmentCodeSchema, isoDateSchema } from '@/lib/validators/shop';

/** Most pieces one order may carry (a whole wedding party is still under 20). */
export const MAX_ITEMS_PER_ORDER = 20;
/** Furthest ahead a due date may be booked. */
export const MAX_DAYS_AHEAD = 365;
/** Longest window GET /api/capacity answers for (a calendar shows 6 weeks). */
export const MAX_CAPACITY_DAYS = 62;

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'jazzcash', 'easypaisa'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa',
};

const money = (label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be whole rupees`)
    .min(0, `${label} can't be negative`)
    .max(1_000_000, `${label} is too large`);

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long (${max} characters max)`)
    .transform((v) => v || null)
    .nullable()
    .default(null);

// ---------------------------------------------------------------------------
// POST /api/orders
// ---------------------------------------------------------------------------

/** One piece. Measurements are copied from the profile when the order is booked. */
export const orderItemSchema = z.object({
  garmentCode: garmentCodeSchema,
  /** The measurement profile to stitch from. Null when the customer is measured later. */
  profileId: z.number().int().positive('Pick a measurement profile').max(MAX_ID, 'Pick a measurement profile').nullable().default(null),
  price: money('Price'),
  /** Fabric and design note, e.g. "Customer's cloth, 2 pockets" (stored as design_notes). */
  fabricNote: optionalText(200, 'Fabric note'),
});
export type OrderItemInput = z.input<typeof orderItemSchema>;

export const advanceSchema = z.object({
  amount: money('Advance'),
  method: z.enum(PAYMENT_METHODS, { error: 'Pick how the advance was paid' }).default('cash'),
});

export const createOrderSchema = z
  .object({
    customerId: z.number({ error: 'Choose a customer' }).int().positive('Choose a customer').max(MAX_ID, 'Choose a customer'),
    dueDate: isoDateSchema,
    items: z
      .array(orderItemSchema)
      .min(1, 'Add at least one piece')
      .max(MAX_ITEMS_PER_ORDER, `At most ${MAX_ITEMS_PER_ORDER} pieces in one order`),
    advance: advanceSchema.default({ amount: 0, method: 'cash' }),
    notes: optionalText(500, 'Notes'),
  })
  .refine((o) => o.advance.amount <= orderTotal(o.items), {
    path: ['advance', 'amount'],
    message: "Advance can't be more than the order total",
  });
export type CreateOrderInput = z.input<typeof createOrderSchema>;
export type CreateOrderData = z.output<typeof createOrderSchema>;

/** Sum of the item prices. */
export function orderTotal(items: readonly { price: number }[]): number {
  return items.reduce((sum, i) => sum + (Number.isFinite(i.price) ? i.price : 0), 0);
}

/**
 * The Idempotency-Key header: the client makes one random key per order it
 * means to book and sends the same key on every retry of that order.
 */
export const idempotencyKeySchema = z
  .string({ error: 'Send an Idempotency-Key header (e.g. a UUID) with every new order' })
  .trim()
  .min(8, 'Idempotency-Key must be 8 to 100 characters')
  .max(100, 'Idempotency-Key must be 8 to 100 characters')
  .regex(/^[A-Za-z0-9._:-]+$/, 'Idempotency-Key may only use letters, digits and . _ : -');

// ---------------------------------------------------------------------------
// GET /api/capacity?from=&to= and GET /api/orders?status=&due=&karigar=&search=
// ---------------------------------------------------------------------------

/** Days between two YYYY-MM-DD dates (to - from). */
export function daysBetween(from: string, to: string): number {
  const ms = (d: string) => {
    const [y, m, day] = d.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

/** Adds n days to YYYY-MM-DD without time-zone shifts. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** '2026-12' -> first and last day of that month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}

export const capacityQuerySchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .refine((q) => q.to >= q.from, { path: ['to'], message: '"to" must be on or after "from"' })
  .refine((q) => daysBetween(q.from, q.to) < MAX_CAPACITY_DAYS, {
    path: ['to'],
    message: `Ask for at most ${MAX_CAPACITY_DAYS} days at a time`,
  });

export const ORDER_STATUSES = [
  'booked',
  'cutting',
  'stitching',
  'ready',
  'alteration_requested',
  'delivered',
  'cancelled',
] as const;

export const orderListQuerySchema = z.object({
  status: z.union([z.literal(''), z.enum(ORDER_STATUSES, { error: 'Unknown status' })]).default(''),
  due: z.union([z.literal(''), isoDateSchema]).default(''),
  karigar: z.union([z.literal(''), z.coerce.number().int().positive('Karigar id must be a whole number').max(MAX_ID, 'Karigar id is too large')]).default(''),
  /** Part of an order number ("SB-1008", "1008") or of the customer's phone. */
  search: z.string().trim().max(50, 'Search is too long').default(''),
});
export type OrderListQuery = z.output<typeof orderListQuerySchema>;

// ---------------------------------------------------------------------------
// What the API and the services return (camelCase)
// ---------------------------------------------------------------------------

export interface DayCapacity {
  date: string;
  /** Pieces the shop can take for this due date. */
  capacity: number;
  booked: number;
  /** capacity - booked, or 0 when the day is closed or past. */
  remaining: number;
  closed: boolean;
  closedReason: string | null;
  /** Before today in the shop's time zone. */
  past: boolean;
}

export interface CapacityRange {
  today: string;
  days: DayCapacity[];
}

/** One piece as the order list (board cards) shows it. */
export interface OrderPiece {
  id: number;
  garmentCode: string;
  garmentName: string;
  status: string;
  fabricNote: string | null;
  /** Who stitches it, or null while nobody is assigned. */
  karigar: { id: number; name: string } | null;
}

/** One piece with everything the order detail page needs. */
export interface OrderItemSummary extends OrderPiece {
  profileId: number | null;
  profileLabel: string | null;
  measurements: Record<string, number>;
  price: number;
}

export interface OrderSummary {
  id: number;
  orderNo: string;
  customer: { id: number; name: string; phone: string };
  bookedOn: string;
  dueDate: string;
  status: string;
  pieces: number;
  total: number;
  paid: number;
  balance: number;
  notes: string | null;
  createdAt: string;
}

/** GET /api/orders: `pieces` is the count, `items` the pieces themselves. */
export interface OrderListItem extends OrderSummary {
  items: OrderPiece[];
}

export interface BookedOrder extends OrderSummary {
  items: OrderItemSummary[];
  advance: { amount: number; method: PaymentMethod } | null;
}

/**
 * GET /api/orders/:id for a karigar: only the pieces assigned to them, and no
 * prices, payments or customer phone (karigars get 403 on the payments route too).
 */
export interface KarigarOrder {
  id: number;
  orderNo: string;
  customer: { name: string };
  bookedOn: string;
  dueDate: string;
  status: string;
  notes: string | null;
  items: Omit<OrderItemSummary, 'price'>[];
}

// ---------------------------------------------------------------------------
// Payments: POST / GET /api/orders/:id/payments
// ---------------------------------------------------------------------------

export const PAYMENT_KINDS = ['advance', 'balance', 'other'] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  advance: 'Advance',
  balance: 'Balance',
  other: 'Other',
};

export const orderIdSchema = z.coerce
  .number({ error: 'Order id must be a number' })
  .int('Order id must be a whole number')
  .positive('Order id must be a whole number')
  .max(MAX_ID, 'Order id is too large');

/**
 * One payment against an order. The amount must be at least Rs 1 and may not
 * be more than the balance due (the server checks that against the database).
 */
export const recordPaymentSchema = z.object({
  amount: money('Amount').min(1, 'Amount must be at least Rs 1'),
  method: z.enum(PAYMENT_METHODS, { error: 'Pick how the customer paid' }).default('cash'),
  kind: z.enum(PAYMENT_KINDS, { error: 'Pick advance, balance or other' }).default('balance'),
  note: optionalText(200, 'Note'),
});
export type RecordPaymentInput = z.input<typeof recordPaymentSchema>;
export type RecordPaymentData = z.output<typeof recordPaymentSchema>;

export interface Payment {
  id: number;
  orderId: number;
  amount: number;
  method: PaymentMethod;
  kind: PaymentKind;
  note: string | null;
  /** Name of the owner who took the money, or null if that user was removed. */
  receivedBy: string | null;
  createdAt: string;
}

/** Money position of one order. balance is 0 for a cancelled order. */
export interface PaymentSummary {
  orderId: number;
  orderNo: string;
  status: string;
  total: number;
  paid: number;
  balance: number;
}

export interface OrderPayments {
  payments: Payment[];
  summary: PaymentSummary;
}
