// GET /api/reports/orders/export?from=&to=&by=booked|due (CSV stream) [B]
//
// Every order booked (by=booked, the default) or due (by=due) in the range:
// order, dates, status, customer, phone, pieces, garments, total, paid,
// balance, delivered at. Owner only.
//   from, to   YYYY-MM-DD (optional; default the last 30 days, at most 366)
//   200 text/csv attachment orders-<by>-<from>-to-<to>.csv, streamed from a database cursor
//   400 validation | 401 | 403

import { withHandler } from '@/server/http/handler';
import { queryObject, rangeQuerySchema } from '@/lib/validators/reports';
import { exportOrdersCsv } from '@/server/services/reports';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req, user, requestId }) => {
  const { from, to, by } = rangeQuerySchema(undefined, 30).parse(queryObject(req.nextUrl.searchParams));
  logAudit('report.exported', { userId: user.id, requestId, report: 'orders', from, to, by });
  return exportOrdersCsv(from, to, by);
});
