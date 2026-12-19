// GET /api/reports/payouts/export?month= (CSV stream) [B]
//
// One line per delivered piece in the month: earned on, karigar, phone, order,
// garment, amount, paid / unpaid, paid at. Owner only.
//   month   YYYY-MM (optional; default this month)
//   200 text/csv attachment karigar-payouts-YYYY-MM.csv, streamed from a database cursor
//   400 validation | 401 | 403

import { withHandler } from '@/server/http/handler';
import { payoutsQuerySchema, queryObject } from '@/lib/validators/reports';
import { exportPayoutsCsv } from '@/server/services/reports';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async ({ req, user, requestId }) => {
  const { month } = payoutsQuerySchema().parse(queryObject(req.nextUrl.searchParams));
  logAudit('report.exported', { userId: user.id, requestId, report: 'payouts', month });
  return exportPayoutsCsv(month);
});
