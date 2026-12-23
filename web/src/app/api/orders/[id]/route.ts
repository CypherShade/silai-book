// GET /api/orders/:id [B]
//
// Owner: any order. Customer: their own. Karigar: orders with a piece assigned to them.
//       200 { order }  Owner, Customer: BookedOrder (summary, items with measurements, advance)
//                      Karigar: KarigarOrder (only their own items; no prices, payments or phone)
//       400 bad id | 403 not their order | 404 ORDER_NOT_FOUND
// History, photos, payments and the slip have their own routes under /api/orders/:id.

import { withHandler } from '@/server/http/handler';
import { orderIdSchema } from '@/lib/validators/order';
import { getOrder } from '@/server/services/booking';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'customer', 'karigar'] }, async ({ params, user }) => {
  const orderId = orderIdSchema.parse(params.id);
  const order = await getOrder(orderId, user);
  return Response.json({ order });
});
