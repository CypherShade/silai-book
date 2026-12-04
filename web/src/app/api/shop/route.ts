// GET / PUT /api/shop [A]
//
// GET  any logged-in user   200 { shop } | 404 SHOP_NOT_SET_UP
// PUT  owner                200 { shop } | 400 validation
//      Body: { name, phone?, address?, dailyCapacity }  (whole resource: PUT replaces it)

import { withHandler } from '@/server/http/handler';
import { shopSchema } from '@/lib/validators/shop';
import { getShop, updateShop } from '@/server/services/shop';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'karigar', 'customer'] }, async () => {
  return Response.json({ shop: await getShop() });
});

export const PUT = withHandler({ roles: ['owner'], schema: shopSchema }, async ({ body, user, requestId }) => {
  const shop = await updateShop(body);
  logAudit('shop.updated', { userId: user.id, requestId, dailyCapacity: shop.dailyCapacity });
  return Response.json({ shop });
});
