// GET /api/garment-types [A]
//
// Any logged-in user. 200 { garmentTypes }
// The owner gets every type with karigar rates; everyone else gets active
// types without karigar rates.

import { withHandler } from '@/server/http/handler';
import { listGarmentTypes } from '@/server/services/shop';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner', 'karigar', 'customer'] }, async ({ user }) => {
  return Response.json({ garmentTypes: await listGarmentTypes({ forOwner: user.role === 'owner' }) });
});
