// PATCH /api/orders/:id/items/:itemId/karigar [C]
//
// Owner only. { karigarId: 5 }     give the piece to a karigar (or to another one)
//             { karigarId: null }  take it back, only while the piece is still booked
//   200 { item: { id, karigar: { id, name } | null } }
//   400 validation | 404 ORDER_NOT_FOUND, ITEM_NOT_FOUND, KARIGAR_NOT_FOUND
//   422 KARIGAR_INACTIVE | KARIGAR_REQUIRED | ITEM_CLOSED (delivered or cancelled)

import { withHandler } from '@/server/http/handler';
import { assignKarigarSchema } from '@/lib/validators/karigar';
import { orderIdSchema } from '@/lib/validators/order';
import { itemIdSchema } from '@/lib/validators/workflow';
import { assignKarigar } from '@/server/services/karigars';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const PATCH = withHandler(
  { roles: ['owner'], schema: assignKarigarSchema },
  async ({ params, body, user, requestId }) => {
    const orderId = orderIdSchema.parse(params.id);
    const itemId = itemIdSchema.parse(params.itemId);
    const result = await assignKarigar(orderId, itemId, body.karigarId);
    logAudit('item.assigned', { userId: user.id, requestId, orderId, itemId, karigarId: body.karigarId });
    return Response.json(result);
  },
);
