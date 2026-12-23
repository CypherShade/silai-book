// PATCH /api/orders/:id/status (Delivered / Cancelled) [C]
//
// { status: 'delivered', override?: true, note? }   Owner. Every piece must be ready and the
//                                                   balance paid, unless override is true.
// { status: 'cancelled', note? }                    Owner, or the customer whose order it is.
//                                                   Only while every piece is still booked.
//   200 { order: { id, orderNo, status } }
//   400 validation | 403 not their order, or a customer delivering | 404 ORDER_NOT_FOUND
//   422 INVALID_TRANSITION | BALANCE_DUE (details: total, paid, balance)
// The audit log line is written by the order.statusChanged listener.

import { withHandler } from '@/server/http/handler';
import { orderIdSchema } from '@/lib/validators/order';
import { orderStatusSchema } from '@/lib/validators/workflow';
import { changeOrderStatus } from '@/server/services/workflow';

export const runtime = 'nodejs';

export const PATCH = withHandler(
  { roles: ['owner', 'customer'], schema: orderStatusSchema },
  async ({ params, body, user, requestId }) => {
    const orderId = orderIdSchema.parse(params.id);
    return Response.json(await changeOrderStatus(orderId, body, user, requestId));
  },
);
