// GET / POST /api/customers [B]
//
// Owner only.
// GET  ?search=ali | ?search=0300   200 { customers: CustomerListItem[] }   (max 50)
// POST { name, phone }              201 { customer } + Location   (adds a walk-in customer)
//                                   400 validation | 409 PHONE_TAKEN

import { withHandler } from '@/server/http/handler';
import { customerSchema, customerSearchSchema } from '@/lib/validators/customer';
import { createWalkInCustomer, searchCustomers } from '@/server/services/customers';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req }) => {
  const search = customerSearchSchema.parse(req.nextUrl.searchParams.get('search') ?? '');
  const customers = await searchCustomers(search);
  return Response.json({ customers });
});

export const POST = withHandler(
  { roles: ['owner'], schema: customerSchema },
  async ({ body, user, requestId }) => {
    const customer = await createWalkInCustomer(body);
    logAudit('customer.created', { userId: user.id, requestId, customerId: customer.id });
    return Response.json(
      { customer },
      { status: 201, headers: { Location: `/api/customers/${customer.id}` } },
    );
  },
);
