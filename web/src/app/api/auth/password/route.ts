// PATCH /api/auth/password [A]
//
// Body: { currentPassword, newPassword }
// 204 | 400 validation or WRONG_PASSWORD | 401 | 429

import { withHandler } from '@/server/http/handler';
import { changePasswordSchema } from '@/lib/validators/auth';
import { changePassword } from '@/server/services/auth';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const PATCH = withHandler(
  {
    roles: ['owner', 'karigar', 'customer'],
    schema: changePasswordSchema,
    // Stops guessing the current password with a stolen session.
    rateLimit: { limit: 5, windowMs: 10 * 60_000, key: 'password' },
  },
  async ({ user, body, requestId }) => {
    await changePassword(user.id, body.currentPassword, body.newPassword);
    logAudit('auth.password_changed', { userId: user.id, requestId });
    return new Response(null, { status: 204 });
  },
);
