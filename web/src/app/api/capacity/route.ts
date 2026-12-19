// GET /api/capacity?from=&to= [B]
//
// Owner, Customer. Remaining pieces per due date, for the booking calendar.
// ?from=2026-12-01&to=2026-12-31 (inclusive, at most 62 days)
// 200 { today, days: [{ date, capacity, booked, remaining, closed, closedReason, past }] }
// 400 missing/bad dates or range too long

import { withHandler } from '@/server/http/handler';
import { capacityQuerySchema } from '@/lib/validators/order';
import { getCapacity } from '@/server/services/booking';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const { from, to } = capacityQuerySchema.parse({ from: sp.get('from') ?? '', to: sp.get('to') ?? '' });
  const capacity = await getCapacity(from, to);
  return Response.json(capacity, { headers: { 'Cache-Control': 'no-store' } });
});
