// POST /api/closed-dates [A]
//
// Owner. Blocks bookings on a date (Eid, holidays).
// 201 { closedDate } + Location | 400 validation or past date
// 409 DAY_HAS_ORDERS (pieces already due that day) | 409 ALREADY_CLOSED
// Body: { date: 'YYYY-MM-DD', reason? }

import { withHandler } from '@/server/http/handler';
import { closedDateSchema } from '@/lib/validators/shop';
import { addClosedDate } from '@/server/services/shop';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler({ roles: ['owner'], schema: closedDateSchema }, async ({ body, user, requestId }) => {
  const closedDate = await addClosedDate(body.date, body.reason);
  logAudit('closed_date.added', { userId: user.id, requestId, date: closedDate.date });
  return Response.json(
    { closedDate },
    { status: 201, headers: { Location: `/api/closed-dates/${closedDate.date}` } },
  );
});
