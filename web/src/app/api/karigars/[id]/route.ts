// PATCH /api/karigars/:id [C]
//
// Owner only. { name?, phone?, password?, isActive? }   send only what changes
//   200 { karigar }
//   400 validation or empty body | 404 KARIGAR_NOT_FOUND | 409 PHONE_TAKEN
// isActive: false stops new logins and hides the karigar from the assign list.

import { withHandler } from '@/server/http/handler';
import { karigarIdSchema, updateKarigarSchema } from '@/lib/validators/karigar';
import { updateKarigar } from '@/server/services/karigars';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const PATCH = withHandler(
  { roles: ['owner'], schema: updateKarigarSchema },
  async ({ params, body, user, requestId }) => {
    const id = karigarIdSchema.parse(params.id);
    const karigar = await updateKarigar(id, body);
    // Field names only: a password must never reach the log.
    logAudit('karigar.updated', { userId: user.id, requestId, karigarId: id, changed: Object.keys(body) });
    return Response.json({ karigar });
  },
);
