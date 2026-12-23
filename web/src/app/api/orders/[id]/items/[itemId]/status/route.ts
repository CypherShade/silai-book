// PATCH /api/orders/:id/items/:itemId/status [C]
//
// Owner, or the karigar the piece is assigned to.
// { status: 'cutting' | 'stitching' | 'ready' | 'alteration_requested', note? }
//   200 { item: { id, status }, order: { id, orderNo, status } }   the order's status follows its pieces
//   400 validation | 403 someone else's piece, or the move isn't for this role
//   404 ORDER_NOT_FOUND, ITEM_NOT_FOUND
//   422 INVALID_TRANSITION (e.g. booked -> ready) | KARIGAR_REQUIRED (cutting needs a karigar)
// The audit log line is written by the order.statusChanged listener.

import { withHandler } from '@/server/http/handler';
import { orderIdSchema } from '@/lib/validators/order';
import { itemIdSchema, itemStatusSchema } from '@/lib/validators/workflow';
import { changeItemStatus } from '@/server/services/workflow';

export const runtime = 'nodejs';

export const PATCH = withHandler(
  { roles: ['owner', 'karigar'], schema: itemStatusSchema },
  async ({ params, body, user, requestId }) => {
    const orderId = orderIdSchema.parse(params.id);
    const itemId = itemIdSchema.parse(params.itemId);
    return Response.json(await changeItemStatus(orderId, itemId, body, user, requestId));
  },
);
