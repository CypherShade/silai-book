// storage service [C]
//
// Design photos of a piece. The picture goes to Cloudinary, its address goes
// into item_photos. Used by the photo Route Handlers and, directly, by the
// order detail page (Server Component).
//
// Uploading:
//   1. check the order, the piece and the number of photos (cheap, no upload yet)
//   2. stream the file to Cloudinary
//   3. in a short transaction: lock the order, check again, INSERT
//      (if that fails, the uploaded file is removed again)
// Step 2 is outside the transaction on purpose: a slow upload must not hold a
// row lock and one of the five database connections.
//
// CLOUDINARY_URL is read here on first use, so the rest of the app runs without it.
// Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { db, withTransaction, type Queryable } from '@/server/db';
import { env } from '@/server/env';
import { AppError } from '@/server/http/AppError';
import { logger } from '@/server/logger';
import { MAX_PHOTOS_PER_ITEM } from '@/lib/validators/photo';
import type { ItemPhoto } from '@/lib/validators/karigar';
import type { SessionUser } from '@/lib/validators/auth';

const FOLDER = 'silaibook/design-photos';

// ---------------------------------------------------------------------------
// Cloudinary
// ---------------------------------------------------------------------------

/** cloudinary://<api key>:<api secret>@<cloud name> */
function configureCloudinary(): void {
  const value = env().CLOUDINARY_URL;
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== 'cloudinary:' || !url.hostname || !url.username || !url.password) {
    throw new AppError(503, 'STORAGE_NOT_CONFIGURED', 'Photo storage is not set up. Check CLOUDINARY_URL in .env.');
  }
  cloudinary.config({
    cloud_name: url.hostname,
    api_key: decodeURIComponent(url.username),
    api_secret: decodeURIComponent(url.password),
    secure: true,
  });
}

/** Cloudinary's upload_stream works with a callback; this wraps it in a Promise. */
function uploadToCloudinary(file: Buffer): Promise<UploadApiResponse> {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: FOLDER, resource_type: 'image' }, (error, result) => {
      if (result) return resolve(result);
      logger.error('photo upload failed', { reason: error?.message, httpCode: error?.http_code });
      reject(new AppError(502, 'PHOTO_UPLOAD_FAILED', 'The photo could not be saved. Please try again.'));
    });
    stream.end(file);
  });
}

/** Never throws: the database row is already gone, so a leftover file is only worth a log line. */
async function removeFromCloudinary(publicId: string): Promise<void> {
  try {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    logger.warn('photo left behind on Cloudinary', { publicId, reason: (err as { message?: string }).message });
  }
}

/**
 * The first bytes of a file say what it really is. file.type is only what the
 * browser claims, so an .exe renamed to .jpg is caught here.
 */
export function isImage(file: Buffer): boolean {
  const jpeg = file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const png = file.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const webp = file.toString('latin1', 0, 4) === 'RIFF' && file.toString('latin1', 8, 12) === 'WEBP';
  return jpeg || png || webp;
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

/** 404 no such order or piece | 422 ORDER_CLOSED, PHOTO_LIMIT */
async function assertCanAddPhoto(q: Queryable, orderId: number, itemId: number): Promise<void> {
  const { rows } = await q.query<{ status: string; photos: number }>(
    `SELECT o.status, (SELECT count(*) FROM item_photos p WHERE p.order_item_id = oi.id) AS photos
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
      WHERE oi.id = $1 AND oi.order_id = $2`,
    [itemId, orderId],
  );
  if (!rows[0]) throw AppError.notFound('This order has no such item', 'ITEM_NOT_FOUND');
  if (rows[0].status === 'delivered' || rows[0].status === 'cancelled') {
    throw AppError.unprocessable('ORDER_CLOSED', `This order is already ${rows[0].status}`);
  }
  if (rows[0].photos >= MAX_PHOTOS_PER_ITEM) {
    throw AppError.unprocessable('PHOTO_LIMIT', `A piece can have at most ${MAX_PHOTOS_PER_ITEM} photos`);
  }
}

/** 400 not really an image | 502 Cloudinary refused | 503 CLOUDINARY_URL missing */
export async function addItemPhoto(orderId: number, itemId: number, file: Buffer, user: SessionUser): Promise<ItemPhoto> {
  if (!isImage(file)) {
    throw AppError.badRequest('This file is not a photo', [{ path: 'photo', message: 'This file is not a photo' }]);
  }
  await assertCanAddPhoto(db, orderId, itemId);
  const uploaded = await uploadToCloudinary(file);

  try {
    return await withTransaction(async (tx) => {
      // Two uploads at once could both count 3 photos: the lock makes the second wait and count again.
      await tx.query('SELECT id FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
      await assertCanAddPhoto(tx, orderId, itemId);
      const { rows } = await tx.query<ItemPhoto>(
        `INSERT INTO item_photos (order_item_id, public_id, url, width, height, bytes, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, url`,
        [itemId, uploaded.public_id, uploaded.secure_url, uploaded.width, uploaded.height, file.length, user.id],
      );
      return rows[0]!;
    });
  } catch (err) {
    await removeFromCloudinary(uploaded.public_id);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Delete and list
// ---------------------------------------------------------------------------

/**
 * Deletes a photo while its order is still Booked. After that the karigar may
 * be working from it.
 * 404 PHOTO_NOT_FOUND | 422 ORDER_STARTED
 */
export async function deletePhoto(photoId: number): Promise<void> {
  const publicId = await withTransaction(async (tx) => {
    const { rows } = await tx.query<{ public_id: string; status: string }>(
      `SELECT p.public_id, o.status
         FROM item_photos p
         JOIN order_items oi ON oi.id = p.order_item_id
         JOIN orders o ON o.id = oi.order_id
        WHERE p.id = $1
          FOR UPDATE OF o`,
      [photoId],
    );
    if (!rows[0]) throw AppError.notFound('Photo not found', 'PHOTO_NOT_FOUND');
    if (rows[0].status !== 'booked') {
      throw AppError.unprocessable('ORDER_STARTED', 'Photos can only be deleted while the order is still booked');
    }
    await tx.query('DELETE FROM item_photos WHERE id = $1', [photoId]);
    return rows[0].public_id;
  });
  await removeFromCloudinary(publicId);
}

/** Every photo of an order, oldest first, with the piece it belongs to. */
export async function listOrderPhotos(orderId: number): Promise<(ItemPhoto & { itemId: number })[]> {
  const { rows } = await db.query<ItemPhoto & { itemId: number }>(
    `SELECT p.id, p.url, p.order_item_id AS "itemId"
       FROM item_photos p
       JOIN order_items oi ON oi.id = p.order_item_id
      WHERE oi.order_id = $1
      ORDER BY p.id`,
    [orderId],
  );
  return rows;
}
