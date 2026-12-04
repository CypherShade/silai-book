// PUT /api/garment-types/:code [A]
//
// Owner. Replaces the garment type with this code, or creates it (PUT is idempotent).
// 200 { garmentType } updated | 201 { garmentType } + Location created | 400 validation
// Body: { name, fieldDefinitions: [{ key, label, unit }], customerPrice, karigarRate, isActive?, sortOrder? }

import { withHandler } from '@/server/http/handler';
import { garmentCodeSchema, garmentTypeSchema } from '@/lib/validators/shop';
import { upsertGarmentType } from '@/server/services/shop';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const PUT = withHandler(
  { roles: ['owner'], schema: garmentTypeSchema },
  async ({ params, body, user, requestId }) => {
    const code = garmentCodeSchema.parse(params.code);
    const { garmentType, created } = await upsertGarmentType(code, body);
    logAudit(created ? 'garment_type.created' : 'garment_type.updated', { userId: user.id, requestId, code });
    return Response.json(
      { garmentType },
      created ? { status: 201, headers: { Location: `/api/garment-types/${code}` } } : undefined,
    );
  },
);
