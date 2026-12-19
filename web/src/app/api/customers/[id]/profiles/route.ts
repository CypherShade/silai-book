// GET / POST /api/customers/:id/profiles [B]
//
// Owner, or the customer themself (a customer may only use their own id).
// GET  ?garment=kurta (optional)              200 { profiles: MeasurementProfile[] } newest first
//      400 bad id or garment | 403 another customer | 404 customer not found
// POST { garmentCode, label?, notes?, measurements: { chest: 40, ... } }
//                                             201 { profile } + Location
//      Always a new dated profile: older ones for the same garment and label stay as history.
//      400 validation (details[].path like "measurements.chest") | 403 | 404
//      422 GARMENT_INACTIVE

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { customerIdSchema } from '@/lib/validators/customer';
import { newProfileBaseSchema, profileGarmentFilterSchema } from '@/lib/validators/garments';
import { createProfile, listProfiles } from '@/server/services/profiles';
import { logAudit } from '@/server/logger';
import type { SessionUser } from '@/lib/validators/auth';

export const runtime = 'nodejs';

/** Ownership check: customers only reach their own profiles. */
function ownCustomerId(rawId: string | undefined, user: SessionUser): number {
  const id = customerIdSchema.parse(rawId);
  if (user.role === 'customer' && user.id !== id) throw AppError.forbidden();
  return id;
}

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ params, user, req }) => {
  const id = ownCustomerId(params.id, user);
  const garment = profileGarmentFilterSchema.parse(req.nextUrl.searchParams.get('garment') ?? '');
  const profiles = await listProfiles(id, garment);
  return Response.json({ profiles });
});

export const POST = withHandler(
  { roles: ['owner', 'customer'], schema: newProfileBaseSchema },
  async ({ params, body, user, requestId }) => {
    const id = ownCustomerId(params.id, user);
    const profile = await createProfile(id, body);
    logAudit('profile.created', { userId: user.id, requestId, customerId: id, profileId: profile.id });
    return Response.json({ profile }, { status: 201, headers: { Location: `/api/profiles/${profile.id}` } });
  },
);
