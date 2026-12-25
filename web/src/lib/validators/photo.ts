// Zod: design photos [C]
//
// Shared by PhotoUploader (checks before sending) and the photos Route
// Handler (checks again), so both use the same limits.
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';
import { MAX_ID } from '@/lib/validators/id';

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const MAX_PHOTOS_PER_ITEM = 4;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** The "photo" field of the upload form. */
export const photoFileSchema = z
  .file({ error: 'Choose a photo to upload' })
  .min(1, 'This file is empty')
  .max(MAX_PHOTO_BYTES, 'The photo is larger than 3 MB')
  .mime([...PHOTO_TYPES], 'Only JPEG, PNG and WebP photos are allowed');

/** The :id in /api/photos/:id. */
export const photoIdSchema = z.coerce
  .number({ error: 'Photo id must be a number' })
  .int('Photo id must be a whole number')
  .positive('Photo id must be a whole number')
  .max(MAX_ID, 'Photo id is too large');
