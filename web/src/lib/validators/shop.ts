// Zod: shop settings [A]
//
// Shared by the settings forms and the Route Handlers. API bodies use
// camelCase; the service maps them to the snake_case columns.

import { z } from 'zod';

const money = (label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be whole rupees`)
    .min(0, `${label} can't be negative`)
    .max(1_000_000, `${label} is too large`);

// ---------------------------------------------------------------------------
// Shop: PUT /api/shop
// ---------------------------------------------------------------------------

export const shopSchema = z.object({
  name: z.string().trim().min(2, 'Enter the shop name').max(80, 'Name is too long'),
  // Landlines are allowed here, so only digits, spaces, + and - are checked.
  phone: z
    .string()
    .trim()
    .max(20, 'Phone is too long')
    .regex(/^[0-9+\-\s]*$/, 'Use digits only')
    .transform((v) => v || null)
    .nullable()
    .default(null),
  address: z
    .string()
    .trim()
    .max(200, 'Address is too long')
    .transform((v) => v || null)
    .nullable()
    .default(null),
  dailyCapacity: z
    .number({ error: 'Daily capacity must be a number' })
    .int('Daily capacity must be a whole number')
    .min(0, "Daily capacity can't be negative")
    .max(1000, 'Daily capacity is too large'),
});
export type ShopInput = z.input<typeof shopSchema>;
export type ShopUpdate = z.output<typeof shopSchema>;

// ---------------------------------------------------------------------------
// Garment types: PUT /api/garment-types/:code
// ---------------------------------------------------------------------------

/** Same rule as the garment_types_code_format CHECK in the migration. */
export const garmentCodeSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{1,39}$/, 'Code must be lowercase letters, digits and _ (e.g. shalwar_kameez)');

export const fieldDefinitionSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, 'Field key must be lowercase letters, digits and _'),
  label: z.string().trim().min(1, 'Field label is required').max(40),
  unit: z.enum(['in', 'cm']).default('in'),
});
export type FieldDefinition = z.output<typeof fieldDefinitionSchema>;

/** PUT replaces the whole garment type (create it if the code is new). */
export const garmentTypeSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a name').max(60),
    fieldDefinitions: z
      .array(fieldDefinitionSchema)
      .min(1, 'Add at least one measurement field')
      .max(30, 'At most 30 fields'),
    customerPrice: money('Customer price'),
    karigarRate: money('Karigar rate'),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .refine((v) => v.karigarRate <= v.customerPrice, {
    path: ['karigarRate'],
    message: "Karigar rate can't be more than the customer price",
  })
  .refine((v) => new Set(v.fieldDefinitions.map((f) => f.key)).size === v.fieldDefinitions.length, {
    path: ['fieldDefinitions'],
    message: 'Each measurement field needs a different key',
  });
export type GarmentTypeInput = z.input<typeof garmentTypeSchema>;
export type GarmentTypeUpdate = z.output<typeof garmentTypeSchema>;

// ---------------------------------------------------------------------------
// Closed dates: POST /api/closed-dates, DELETE /api/closed-dates/:date
// ---------------------------------------------------------------------------

/** A real calendar date as YYYY-MM-DD (rejects 2026-02-30). */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((v) => {
    const [y, m, d] = v.split('-').map(Number) as [number, number, number];
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, 'Not a real date');

export const closedDateSchema = z.object({
  date: isoDateSchema,
  reason: z
    .string()
    .trim()
    .max(100, 'Reason is too long')
    .transform((v) => v || null)
    .nullable()
    .default(null),
});
export type ClosedDateInput = z.input<typeof closedDateSchema>;

// ---------------------------------------------------------------------------
// Shapes returned by the API (and passed from the settings page to its forms)
// ---------------------------------------------------------------------------

export interface Shop {
  name: string;
  phone: string | null;
  address: string | null;
  dailyCapacity: number;
  updatedAt: string;
}

export interface GarmentType {
  code: string;
  name: string;
  fieldDefinitions: FieldDefinition[];
  customerPrice: number;
  /** Only sent to the owner. */
  karigarRate?: number;
  isActive: boolean;
  sortOrder: number;
}

export interface ClosedDate {
  date: string;
  reason: string | null;
}
