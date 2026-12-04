// POST /api/auth/register [A]
//
// Public. Creates a customer account and logs it in.
// 201 { user } + session cookie | 400 validation | 409 PHONE_TAKEN | 429

import { withHandler } from '@/server/http/handler';
import { registerSchema } from '@/lib/validators/auth';
import { registerCustomer } from '@/server/services/auth';
import { signSession } from '@/server/auth/jwt';
import { setSessionCookie } from '@/server/auth/session';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler(
  { schema: registerSchema, rateLimit: { limit: 5, windowMs: 10 * 60_000, key: 'register' } },
  async ({ body, requestId }) => {
    const user = await registerCustomer(body);
    await setSessionCookie(await signSession(user));
    logAudit('auth.register', { userId: user.id, requestId });
    return Response.json({ user }, { status: 201, headers: { Location: '/api/auth/me' } });
  },
);
