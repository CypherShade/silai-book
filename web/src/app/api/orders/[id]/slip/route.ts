// GET /api/orders/:id/slip (PDF stream) [C]
//
// Owner: any order. Customer: their own. Karigar: 403 (the slip shows prices).
//   200 application/pdf, streamed | 400 bad id | 403 not their order | 404 ORDER_NOT_FOUND

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { orderIdSchema } from '@/lib/validators/order';
import { getBookedOrder, getStatusToken } from '@/server/services/booking';
import { streamSlip } from '@/server/services/pdf';
import { getShop } from '@/server/services/shop';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ params, user }) => {
  const order = await getBookedOrder(orderIdSchema.parse(params.id));
  if (user.role === 'customer' && order.customer.id !== user.id) throw AppError.forbidden();
  const [shop, statusToken] = await Promise.all([getShop(), getStatusToken(order.id)]);
  return streamSlip(order, shop, statusToken);
});
