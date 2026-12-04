// POST /api/auth/logout [A]
//
// 204 and the session cookie is cleared. Works even when the session has
// already expired, so the browser can always get rid of a stale cookie.

import { withHandler } from '@/server/http/handler';
import { clearSessionCookie } from '@/server/auth/session';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler({}, async ({ user, requestId }) => {
  await clearSessionCookie();
  if (user) logAudit('auth.logout', { userId: user.id, requestId });
  return new Response(null, { status: 204 });
});
