// PUT /api/profiles/:id [B]
//
// Owner, or the customer the profile belongs to.
// Body { label?, notes?, measurements }   200 { profile }
// Corrects the profile in place (idempotent). To record new measurements,
// POST /api/customers/:id/profiles instead, which keeps the old one as history.
// 400 validation | 403 another customer's profile | 404 not found

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { profileIdSchema, updateProfileBaseSchema } from '@/lib/validators/garments';
import { getProfile, updateProfile } from '@/server/services/profiles';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const PUT = withHandler(
  { roles: ['owner', 'customer'], schema: updateProfileBaseSchema },
  async ({ params, body, user, requestId }) => {
    const id = profileIdSchema.parse(params.id);
    const existing = await getProfile(id);
    // Ownership check needs the record, so it lives here, not in withHandler().
    if (user.role === 'customer' && existing.customerId !== user.id) throw AppError.forbidden();
    const profile = await updateProfile(existing, body);
    logAudit('profile.updated', { userId: user.id, requestId, customerId: profile.customerId, profileId: id });
    return Response.json({ profile });
  },
);
