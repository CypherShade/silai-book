// GET /api/reports/revenue?from=&to= [B]
//
// Money received and orders booked per month, plus outstanding balances. Owner only.
//   from, to   YYYY-MM (optional; default the last 6 months, at most 24)
//   200 { from, to, months: [{ month, received, advance, balance, other, booked, orders }],
//         totals: { received, booked, orders },
//         outstanding: { total, count, orders: [{ id, orderNo, customerName, ..., balance }] } }
//   400 validation | 401 | 403

import { withHandler } from '@/server/http/handler';
import { queryObject, revenueQuerySchema } from '@/lib/validators/reports';
import { getRevenueReport } from '@/server/services/reports';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req }) => {
  const { from, to } = revenueQuerySchema().parse(queryObject(req.nextUrl.searchParams));
  return Response.json(await getRevenueReport(from, to), { headers: { 'Cache-Control': 'no-store' } });
});
