// GET /api/reports/turnaround?from=&to= [B]
//
// Days from booking to ready and to delivery, per garment type, for orders
// delivered in the range. Owner only.
//   from, to   YYYY-MM-DD (optional; default the last 90 days, at most 366)
//   200 { from, to, garments: [{ garmentCode, garmentName, pieces, avgDaysToReady,
//         avgDaysToDeliver, onTime, onTimePct }], totals: { pieces, onTime, onTimePct, avgDaysToDeliver } }
//   400 validation | 401 | 403

import { withHandler } from '@/server/http/handler';
import { queryObject, rangeQuerySchema } from '@/lib/validators/reports';
import { getTurnaroundReport } from '@/server/services/reports';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req }) => {
  const { from, to } = rangeQuerySchema(undefined, 90).parse(queryObject(req.nextUrl.searchParams));
  return Response.json(await getTurnaroundReport(from, to), { headers: { 'Cache-Control': 'no-store' } });
});
