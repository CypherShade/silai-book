// PATCH /api/karigars/me [C]
//
// Karigar only: change your own { name, phone }.
//   200 { user } + a new session cookie, because the cookie carries the name
//   400 validation | 401 account switched off | 409 PHONE_TAKEN
// The id comes from the session, and the schema drops every other field, so
// nobody can edit another account or switch themselves on.
// The password has its own route: PATCH /api/auth/password.

import { withHandler } from '@/server/http/handler';
import { updateProfileSchema } from '@/lib/validators/karigar';
import { updateOwnProfile } from '@/server/services/karigars';
import { signSession } from '@/server/auth/jwt';
import { setSessionCookie } from '@/server/auth/session';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const PATCH = withHandler(
  { roles: ['karigar'], schema: updateProfileSchema, rateLimit: { limit: 20, windowMs: 10 * 60_000, key: 'karigar-profile' } },
  async ({ user, body, requestId }) => {
    const karigar = await updateOwnProfile(user.id, body);
    const fresh = { id: karigar.id, name: karigar.name, role: user.role };
    await setSessionCookie(await signSession(fresh));
    logAudit('karigar.profile_updated', { userId: user.id, requestId });
    return Response.json({ user: { ...fresh, phone: karigar.phone } });
  },
);
