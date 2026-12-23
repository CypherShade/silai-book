// GET /api/orders/:id/history [C]
//
// Owner: any order. Customer: their own, without staff names and notes. Karigar: 403.
//   200 { history: HistoryEntry[] }   oldest first; itemId is null for changes to the whole order
//   400 bad id | 403 not their order | 404 ORDER_NOT_FOUND

import { withHandler } from '@/server/http/handler';
import { orderIdSchema } from '@/lib/validators/order';
import { getOrderHistory } from '@/server/services/workflow';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ params, user }) => {
  const history = await getOrderHistory(orderIdSchema.parse(params.id), user);
  return Response.json({ history });
});
