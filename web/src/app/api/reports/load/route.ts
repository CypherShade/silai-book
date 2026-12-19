// GET /api/reports/load?from=&to= [B]
//
// Eid-rush load. Owner only.
//   from, to   YYYY-MM-DD (optional; default today and the next 29 days, at most 92 days)
//   200 { from, to, days: [{ date, capacity, booked, closed, closedReason }],
//         totals: { booked, capacity, fullDays, nearlyFullDays, peak } }
//   400 validation | 401 | 403

import { withHandler } from '@/server/http/handler';
import { loadQuerySchema, queryObject } from '@/lib/validators/reports';
import { getLoadReport } from '@/server/services/reports';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req }) => {
  const { from, to } = loadQuerySchema().parse(queryObject(req.nextUrl.searchParams));
  return Response.json(await getLoadReport(from, to), { headers: { 'Cache-Control': 'no-store' } });
});
