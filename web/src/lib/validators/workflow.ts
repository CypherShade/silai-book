// Zod: status transitions [C]
//
// Bodies of the two status routes, their :itemId param, and the types the
// workflow API returns.
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';
import { MAX_ID } from '@/lib/validators/id';
import { ORDER_STATUSES } from '@/lib/validators/order';

const note = z
  .string()
  .trim()
  .max(200, 'Note is too long (200 characters max)')
  .transform((v) => v || null)
  .nullable()
  .default(null);

/** The :itemId in /api/orders/:id/items/:itemId/... */
export const itemIdSchema = z.coerce
  .number({ error: 'Item id must be a number' })
  .int('Item id must be a whole number')
  .positive('Item id must be a whole number')
  .max(MAX_ID, 'Item id is too large');

/**
 * PATCH /api/orders/:id/items/:itemId/status
 * Every real status is accepted here. Whether the move is allowed is a business
 * rule, so the state machine answers that with 422 (not Zod with 400).
 */
export const itemStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: 'Unknown status' }),
  note,
});
export type ItemStatusInput = z.input<typeof itemStatusSchema>;
export type ItemStatusData = z.output<typeof itemStatusSchema>;

/** PATCH /api/orders/:id/status: only these two apply to the whole order. */
export const orderStatusSchema = z.object({
  status: z.enum(['delivered', 'cancelled'], { error: 'An order can only be set to delivered or cancelled' }),
  /** Owner only: deliver although a balance is still due. */
  override: z.boolean().default(false),
  note,
});
export type OrderStatusInput = z.input<typeof orderStatusSchema>;
export type OrderStatusData = z.output<typeof orderStatusSchema>;

// ---------------------------------------------------------------------------
// What the API and the service return (camelCase)
// ---------------------------------------------------------------------------

/** Answer to an item move. The order's status can change with its pieces. */
export interface ItemStatusResult {
  item: { id: number; status: string };
  order: { id: number; orderNo: string; status: string };
}

export interface OrderStatusResult {
  order: { id: number; orderNo: string; status: string };
}

/** One line of the order's history, oldest first. */
export interface HistoryEntry {
  id: number;
  /** Null when the change was made to the whole order. */
  itemId: number | null;
  garmentName: string | null;
  /** Null on the first line (order booked). */
  from: string | null;
  to: string;
  /** Who did it and their note. Only sent to the owner, null for customers. */
  changedBy: string | null;
  note: string | null;
  createdAt: string;
}
