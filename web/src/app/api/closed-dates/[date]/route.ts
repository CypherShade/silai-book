// DELETE /api/closed-dates/:date [A]
//
// Owner. Opens a closed date for bookings again.
// 204 | 400 not a valid date | 404 the date is not closed

import { withHandler } from '@/server/http/handler';
import { isoDateSchema } from '@/lib/validators/shop';
import { removeClosedDate } from '@/server/services/shop';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const DELETE = withHandler({ roles: ['owner'] }, async ({ params, user, requestId }) => {
  const date = isoDateSchema.parse(params.date);
  await removeClosedDate(date);
  logAudit('closed_date.removed', { userId: user.id, requestId, date });
  return new Response(null, { status: 204 });
});
