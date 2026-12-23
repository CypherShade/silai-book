// POST /api/orders/:id/items/:itemId/photos (multipart, <= 3 MB) [C]
//
// Owner only. Form field "photo": one JPEG, PNG or WebP file.
//   201 { photo: { id, url } } + Location
//   400 not a form, no file, wrong type, or not really an image | 404 ITEM_NOT_FOUND
//   413 larger than 3 MB | 422 PHOTO_LIMIT (4 per piece), ORDER_CLOSED
//   502 PHOTO_UPLOAD_FAILED | 503 STORAGE_NOT_CONFIGURED
// The body is a form, not JSON, so this route reads it itself instead of
// giving withHandler() a schema.

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { orderIdSchema } from '@/lib/validators/order';
import { MAX_PHOTO_BYTES, photoFileSchema } from '@/lib/validators/photo';
import { itemIdSchema } from '@/lib/validators/workflow';
import { addItemPhoto } from '@/server/services/storage';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

/** The form adds a few hundred bytes around the file. */
const MAX_BODY_BYTES = MAX_PHOTO_BYTES + 10_000;

export const POST = withHandler({ roles: ['owner'] }, async ({ req, params, user, requestId }) => {
  const orderId = orderIdSchema.parse(params.id);
  const itemId = itemIdSchema.parse(params.itemId);

  // Refuse a huge upload before reading it into memory.
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'The photo is larger than 3 MB');
  }
  const form = await req.formData().catch(() => {
    throw AppError.badRequest('Send the photo as multipart/form-data', undefined, 'UNSUPPORTED_MEDIA_TYPE');
  });
  const file = photoFileSchema.parse(form.get('photo'));

  const photo = await addItemPhoto(orderId, itemId, Buffer.from(await file.arrayBuffer()), user);
  logAudit('photo.added', { userId: user.id, requestId, orderId, itemId, photoId: photo.id });
  return Response.json({ photo }, { status: 201, headers: { Location: `/api/photos/${photo.id}` } });
});
