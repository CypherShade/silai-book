// Zod: karigar accounts and work [C]
//
// Shared by the owner's karigar forms (React Hook Form + zodResolver) and the
// /api/karigars Route Handlers. Also holds the types the pages and the API return.
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';
import { MAX_ID } from '@/lib/validators/id';
import { phoneSchema, registerSchema } from '@/lib/validators/auth';

const name = z.string().trim().min(2, 'Enter the karigar name').max(80, 'Name is too long');
/** Same password rules as customer registration. */
const password = registerSchema.shape.password;

/** POST /api/karigars. The owner picks the first password and tells the karigar. */
export const createKarigarSchema = z.object({ name, phone: phoneSchema, password });
export type CreateKarigarInput = z.input<typeof createKarigarSchema>;
export type CreateKarigarData = z.output<typeof createKarigarSchema>;

/** PATCH /api/karigars/:id: send only what changes. */
export const updateKarigarSchema = z
  .object({ name, phone: phoneSchema, password, isActive: z.boolean() })
  .partial()
  .refine((v) => Object.values(v).some((field) => field !== undefined), { message: 'Nothing to change' });
export type UpdateKarigarInput = z.input<typeof updateKarigarSchema>;
export type UpdateKarigarData = z.output<typeof updateKarigarSchema>;

/** PATCH /api/karigars/me: a karigar's own name and phone. Nothing else gets through. */
export const updateProfileSchema = z.object({ name: z.string().trim().min(2, 'Enter your name').max(80, 'Name is too long'), phone: phoneSchema });
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type UpdateProfileData = z.output<typeof updateProfileSchema>;

export const karigarIdSchema = z.coerce
  .number({ error: 'Karigar id must be a number' })
  .int('Karigar id must be a whole number')
  .positive('Karigar id must be a whole number')
  .max(MAX_ID, 'Karigar id is too large');

/** PATCH /api/orders/:id/items/:itemId/karigar. null takes the piece back. */
export const assignKarigarSchema = z.object({
  karigarId: z.number({ error: 'Choose a karigar' }).int().positive('Choose a karigar').max(MAX_ID, 'Choose a karigar').nullable(),
});
export type AssignKarigarInput = z.input<typeof assignKarigarSchema>;

// ---------------------------------------------------------------------------
// What the API and the services return (camelCase)
// ---------------------------------------------------------------------------

export interface Karigar {
  id: number;
  name: string;
  phone: string;
  isActive: boolean;
  /** Pieces assigned to them that are not ready yet. */
  openPieces: number;
}

/** What the "assign to" dropdown needs. */
export interface KarigarOption {
  id: number;
  name: string;
}

export interface AssignResult {
  item: { id: number; karigar: KarigarOption | null };
}

/** One measurement with its label from the garment type, e.g. Chest 40 in. */
export interface MeasurementLine {
  label: string;
  value: number;
  unit: string;
}

export interface ItemPhoto {
  id: number;
  url: string;
}

/** The karigar's own details on "My work". */
export interface KarigarProfile {
  name: string;
  phone: string;
}

/** One piece on "My work". No prices and no customer phone. */
export interface KarigarPiece {
  id: number;
  orderId: number;
  orderNo: string;
  customerName: string;
  dueDate: string;
  garmentName: string;
  status: string;
  fabricNote: string | null;
  orderNotes: string | null;
  measurements: MeasurementLine[];
  photos: ItemPhoto[];
}
