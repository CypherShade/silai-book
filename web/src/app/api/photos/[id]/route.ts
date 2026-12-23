// DELETE /api/photos/:id [C]
//
// Owner only, while the order is still Booked.
//   204 deleted | 400 bad id | 404 PHOTO_NOT_FOUND | 422 ORDER_STARTED

import { withHandler } from '@/server/http/handler';
import { photoIdSchema } from '@/lib/validators/photo';
import { deletePhoto } from '@/server/services/storage';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const DELETE = withHandler({ roles: ['owner'] }, async ({ params, user, requestId }) => {
  const photoId = photoIdSchema.parse(params.id);
  await deletePhoto(photoId);
  logAudit('photo.deleted', { userId: user.id, requestId, photoId });
  return new Response(null, { status: 204 });
});
