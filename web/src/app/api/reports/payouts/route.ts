// GET /api/reports/payouts?month= [B]
//
// Karigar payouts earned in one month, per karigar. Owner only.
//   month   YYYY-MM (optional; default this month)
//   200 { month, karigars: [{ karigarId, name, phone, pieces, amount, paid, unpaid }],
//         totals: { pieces, amount, paid, unpaid } }
//   400 validation | 401 | 403

import { withHandler } from '@/server/http/handler';
import { payoutsQuerySchema, queryObject } from '@/lib/validators/reports';
import { getPayoutsReport } from '@/server/services/reports';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req }) => {
  const { month } = payoutsQuerySchema().parse(queryObject(req.nextUrl.searchParams));
  return Response.json(await getPayoutsReport(month), { headers: { 'Cache-Control': 'no-store' } });
});
