// POST /api/customers/:id/login [A + B]
//
// Owner. Body { password }. The first password of a customer the shop added.
// 201 { user } | 400 | 401 | 403 | 404 | 409 HAS_LOGIN

import { withHandler } from '@/server/http/handler';
import { firstPasswordSchema } from '@/lib/validators/auth';
import { customerIdSchema } from '@/lib/validators/customer';
import { createCustomerLogin } from '@/server/services/auth';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler({ roles: ['owner'], schema: firstPasswordSchema }, async ({ params, body, user, requestId }) => {
  const id = customerIdSchema.parse(params.id);
  const customer = await createCustomerLogin(id, body.password);
  logAudit('customer.login_created', { userId: user.id, requestId, customerId: id });
  return Response.json({ user: customer }, { status: 201 });
});
