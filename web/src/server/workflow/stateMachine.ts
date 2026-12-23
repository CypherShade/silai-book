// Order item state machine [C]
//
// The one place that says which status changes are allowed and who may make
// them. Pure TypeScript: no database, no request, so every rule is unit-tested.
//
//   Items    booked -> cutting -> stitching -> ready      assigned karigar, owner
//            ready -> alteration_requested                owner
//            alteration_requested -> stitching            assigned karigar, owner
//   Orders   ready -> delivered                           owner (balance paid or overridden)
//            booked -> cancelled                          owner, customer (own order)
//
// Rules that need the database ("is this the karigar's own item?", "is the
// balance paid?") are checked in services/workflow.ts.
//
// Unlike the rest of src/server this file does not import 'server-only': it
// holds no secrets, and the board and "My pieces" use nextItemStatuses() to
// show only the buttons that will work. The server checks every move again.

import { ORDER_STATUSES } from '@/lib/validators/order';
import type { Role } from '@/lib/validators/auth';

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Move {
  from: OrderStatus;
  to: OrderStatus;
  roles: readonly Role[];
}

/** Moves of one piece. */
export const ITEM_MOVES: readonly Move[] = [
  { from: 'booked', to: 'cutting', roles: ['karigar', 'owner'] },
  { from: 'cutting', to: 'stitching', roles: ['karigar', 'owner'] },
  { from: 'stitching', to: 'ready', roles: ['karigar', 'owner'] },
  { from: 'ready', to: 'alteration_requested', roles: ['owner'] },
  { from: 'alteration_requested', to: 'stitching', roles: ['karigar', 'owner'] },
];

/** Moves of the whole order. */
export const ORDER_MOVES: readonly Move[] = [
  { from: 'ready', to: 'delivered', roles: ['owner'] },
  { from: 'booked', to: 'cancelled', roles: ['owner', 'customer'] },
];

/**
 * 'ok'         the move exists and this role may make it
 * 'forbidden'  the move exists, but not for this role      (403)
 * 'invalid'    there is no such move                       (422)
 */
export type MoveCheck = 'ok' | 'forbidden' | 'invalid';

export function checkMove(moves: readonly Move[], from: OrderStatus, to: OrderStatus, role: Role): MoveCheck {
  const move = moves.find((m) => m.from === from && m.to === to);
  if (!move) return 'invalid';
  return move.roles.includes(role) ? 'ok' : 'forbidden';
}

/** Where this role may move a piece next. Empty when there is nothing to do. */
export function nextItemStatuses(from: string, role: Role): OrderStatus[] {
  return ITEM_MOVES.filter((m) => m.from === from && m.roles.includes(role)).map((m) => m.to);
}

/**
 * The order's status, worked out from its pieces while work is going on:
 *
 *   any piece sent back             -> alteration_requested
 *   every piece ready               -> ready      (this is when order.ready fires)
 *   no piece started                -> booked     (so the order can still be cancelled)
 *   any piece at stitching or ready -> stitching
 *   otherwise                       -> cutting
 *
 * Delivered and cancelled are set on the whole order, never derived.
 */
export function deriveOrderStatus(items: readonly OrderStatus[]): OrderStatus {
  if (items.length === 0) return 'booked';
  if (items.includes('alteration_requested')) return 'alteration_requested';
  if (items.every((s) => s === 'ready')) return 'ready';
  if (items.every((s) => s === 'booked')) return 'booked';
  if (items.some((s) => s === 'stitching' || s === 'ready')) return 'stitching';
  return 'cutting';
}
