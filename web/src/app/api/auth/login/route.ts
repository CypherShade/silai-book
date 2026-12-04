// POST /api/auth/login (rate-limited) [A]
//
// Public. 200 { user } + session cookie | 400 validation | 401 INVALID_CREDENTIALS | 429
//
// Two limits: 5 attempts per minute per IP (in withHandler), and 5 per minute
// per phone number, because an IP can be faked with X-Forwarded-For.

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { hit } from '@/server/http/rateLimit';
import { loginSchema } from '@/lib/validators/auth';
import { verifyLogin } from '@/server/services/auth';
import { signSession } from '@/server/auth/jwt';
import { setSessionCookie } from '@/server/auth/session';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler(
  { schema: loginSchema, rateLimit: { limit: 5, windowMs: 60_000, key: 'login' } },
  async ({ body, requestId, ip }) => {
    const perPhone = hit(`login:phone:${body.phone}`, { limit: 5, windowMs: 60_000 });
    if (!perPhone.allowed) throw AppError.tooManyRequests(perPhone.retryAfterSec);

    try {
      const user = await verifyLogin(body.phone, body.password);
      await setSessionCookie(await signSession(user));
      logAudit('auth.login', { userId: user.id, requestId, ip });
      return Response.json({ user });
    } catch (err) {
      if (err instanceof AppError && err.status === 401) logAudit('auth.login_failed', { phone: body.phone, requestId, ip });
      throw err;
    }
  },
);
