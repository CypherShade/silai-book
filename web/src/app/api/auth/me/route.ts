// GET /api/auth/me [A]
//
// 200 { user } | 401 no session, or the account was deactivated since login

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { findActiveUser } from '@/server/services/auth';
import { clearSessionCookie } from '@/server/auth/session';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'karigar', 'customer'] }, async ({ user }) => {
  const fresh = await findActiveUser(user.id);
  if (!fresh) {
    await clearSessionCookie();
    throw AppError.unauthorized('Your account is no longer active');
  }
  return Response.json({ user: fresh });
});
