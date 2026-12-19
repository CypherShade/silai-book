// GET / PUT /api/customers/:id [B]
//
// GET  Owner, or the customer themself   200 { customer: CustomerDetail }
//      (profile, order history, total spent, balance due, measurement profiles)
//      400 bad id | 403 another customer's record | 404 not found
// PUT  Owner. Body { name, phone }       200 { customer }
//      400 validation | 404 not found | 409 PHONE_TAKEN

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { customerIdSchema, customerSchema } from '@/lib/validators/customer';
import { getCustomerDetail, updateCustomer } from '@/server/services/customers';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ params, user }) => {
  const id = customerIdSchema.parse(params.id);
  // Ownership check: a customer may only read their own record.
  if (user.role === 'customer' && user.id !== id) throw AppError.forbidden();
  const customer = await getCustomerDetail(id);
  return Response.json({ customer });
});

export const PUT = withHandler(
  { roles: ['owner'], schema: customerSchema },
  async ({ params, body, user, requestId }) => {
    const id = customerIdSchema.parse(params.id);
    const customer = await updateCustomer(id, body);
    logAudit('customer.updated', { userId: user.id, requestId, customerId: id });
    return Response.json({ customer });
  },
);
