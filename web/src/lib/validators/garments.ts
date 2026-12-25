// Zod: garment types + measurements [B]
//
// The measurement rules for every garment, shared by the measurement form
// (React Hook Form + zodResolver) and the /api/customers/:id/profiles and
// /api/profiles/:id Route Handlers, so the browser and the server apply
// exactly the same schema to the JSONB `measurements` object.
//
// Two sources of field lists:
// - GARMENT_CATALOGUE below: the shop's starting garments and their fields.
//   It must match the GARMENTS list in seeds/seed.ts (tests/garments.test.ts
//   checks this).
// - garment_types.field_definitions in the database: the owner can add or
//   change fields in Settings, so the server always validates against the
//   live definitions with profileSchemaFor(fieldDefinitions).
//
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';
import { MAX_ID } from '@/lib/validators/id';
import { garmentCodeSchema, type FieldDefinition } from '@/lib/validators/shop';

// ---------------------------------------------------------------------------
// Garment catalogue (the seeded garment types)
// ---------------------------------------------------------------------------

export const GARMENT_CODES = ['shalwar_kameez', 'kurta', 'waistcoat', 'pant', 'ladies_suit', 'sherwani'] as const;
export type GarmentCode = (typeof GARMENT_CODES)[number];

export interface CatalogueGarment {
  code: GarmentCode;
  name: string;
  fields: readonly FieldDefinition[];
}

const inches = (key: string, label: string): FieldDefinition => ({ key, label, unit: 'in' });

/** Per-garment field lists, in the order the darzi measures them. Same as seeds/seed.ts. */
export const GARMENT_CATALOGUE: Record<GarmentCode, CatalogueGarment> = {
  shalwar_kameez: {
    code: 'shalwar_kameez',
    name: 'Shalwar Kameez',
    fields: [
      inches('kameez_length', 'Kameez length'),
      inches('chest', 'Chest'),
      inches('waist', 'Waist'),
      inches('hip', 'Hip'),
      inches('shoulder', 'Shoulder'),
      inches('sleeve', 'Sleeve'),
      inches('collar', 'Collar'),
      inches('cuff', 'Cuff'),
      inches('shalwar_length', 'Shalwar length'),
      inches('pancha', 'Pancha'),
    ],
  },
  kurta: {
    code: 'kurta',
    name: 'Kurta',
    fields: [
      inches('length', 'Length'),
      inches('chest', 'Chest'),
      inches('waist', 'Waist'),
      inches('shoulder', 'Shoulder'),
      inches('sleeve', 'Sleeve'),
      inches('collar', 'Collar'),
      inches('cuff', 'Cuff'),
    ],
  },
  waistcoat: {
    code: 'waistcoat',
    name: 'Waistcoat',
    fields: [
      inches('length', 'Length'),
      inches('chest', 'Chest'),
      inches('waist', 'Waist'),
      inches('shoulder', 'Shoulder'),
      inches('collar', 'Collar'),
    ],
  },
  pant: {
    code: 'pant',
    name: 'Pant',
    fields: [
      inches('length', 'Length'),
      inches('waist', 'Waist'),
      inches('hip', 'Hip'),
      inches('thigh', 'Thigh'),
      inches('knee', 'Knee'),
      inches('bottom', 'Bottom'),
    ],
  },
  ladies_suit: {
    code: 'ladies_suit',
    name: "Ladies' Suit",
    fields: [
      inches('shirt_length', 'Shirt length'),
      inches('chest', 'Chest'),
      inches('waist', 'Waist'),
      inches('hip', 'Hip'),
      inches('shoulder', 'Shoulder'),
      inches('sleeve', 'Sleeve'),
      inches('armhole', 'Armhole'),
      inches('trouser_length', 'Trouser length'),
      inches('bottom', 'Bottom'),
    ],
  },
  sherwani: {
    code: 'sherwani',
    name: 'Sherwani',
    fields: [
      inches('length', 'Length'),
      inches('chest', 'Chest'),
      inches('waist', 'Waist'),
      inches('hip', 'Hip'),
      inches('shoulder', 'Shoulder'),
      inches('sleeve', 'Sleeve'),
      inches('collar', 'Collar'),
    ],
  },
};

// ---------------------------------------------------------------------------
// One measurement value
// ---------------------------------------------------------------------------

/** Largest believable value per unit (a sherwani length is about 44 in / 112 cm). */
const MAX_VALUE = { in: 120, cm: 300 } as const;

/** 40, 15.5 and 15.25 are fine; 15.123 is not (a tape reads to 1/8 inch or 1 mm). */
const hasAtMostTwoDecimals = (v: number) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;

/**
 * A positive length in the field's unit. Accepts a number or the string an
 * <input> gives ("15.5", " 40 "), so the same schema works in the form and
 * on the server. An empty input means "not entered".
 */
export function measurementValueSchema(field: Pick<FieldDefinition, 'label' | 'unit'>) {
  const unit = field.unit ?? 'in';
  const max = MAX_VALUE[unit];
  return z.preprocess(
    (v) => {
      if (typeof v !== 'string') return v;
      const t = v.trim();
      return t === '' ? undefined : Number(t);
    },
    z
      .number({
        error: (iss) =>
          iss.input === undefined ? `Enter ${field.label.toLowerCase()}` : `${field.label} must be a number`,
      })
      .refine((v) => v > 0, `${field.label} must be more than 0`)
      .refine((v) => v <= max, `${field.label} can't be more than ${max} ${unit}`)
      .refine(hasAtMostTwoDecimals, `${field.label}: use at most 2 decimals (e.g. 15.25)`),
  );
}

// ---------------------------------------------------------------------------
// The measurements object (JSONB) for one garment
// ---------------------------------------------------------------------------

/**
 * { chest: 40, waist: 36, ... } with exactly the garment's fields:
 * every field is required, and a key the garment doesn't have is refused.
 */
export function measurementsSchemaFor(fields: readonly FieldDefinition[]) {
  const shape: Record<string, ReturnType<typeof measurementValueSchema>> = {};
  for (const f of fields) shape[f.key] = measurementValueSchema(f);
  return z.strictObject(shape, {
    error: (issue) =>
      issue.code === 'unrecognized_keys'
        ? `Not a measurement for this garment: ${issue.keys.join(', ')}`
        : 'Measurements must be an object',
  });
}

/** Static schemas for the catalogue garments, e.g. garmentMeasurementSchemas.kurta.parse({...}). */
export const garmentMeasurementSchemas = Object.fromEntries(
  GARMENT_CODES.map((code) => [code, measurementsSchemaFor(GARMENT_CATALOGUE[code].fields)]),
) as Record<GarmentCode, ReturnType<typeof measurementsSchemaFor>>;

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

const labelSchema = z
  .string()
  .trim()
  .min(1, 'Enter who this is for (e.g. Self, Son)')
  .max(40, 'Label is too long')
  .default('Self');

const notesSchema = z
  .string()
  .trim()
  .max(500, 'Notes are too long (500 characters max)')
  .transform((v) => v || null)
  .nullable()
  .default(null);

/**
 * POST /api/customers/:id/profiles, first pass (withHandler schema).
 * `measurements` is only checked to be an object here: which keys it needs
 * depends on the garment, so the service checks it again with
 * profileSchemaFor() once it has loaded the garment's live field list.
 */
export const newProfileBaseSchema = z.object({
  garmentCode: garmentCodeSchema,
  label: labelSchema,
  notes: notesSchema,
  measurements: z.record(z.string(), z.unknown(), { error: 'Measurements must be an object' }),
});
export type NewProfileBase = z.output<typeof newProfileBaseSchema>;

/** PUT /api/profiles/:id, first pass. The garment of a profile never changes. */
export const updateProfileBaseSchema = newProfileBaseSchema.omit({ garmentCode: true });
export type UpdateProfileBase = z.output<typeof updateProfileBaseSchema>;

/**
 * The full profile schema for one garment. The form uses it as its resolver
 * and the service uses it on the request body: same rules on both sides.
 */
export function profileSchemaFor(fields: readonly FieldDefinition[]) {
  return z.object({
    label: labelSchema,
    notes: notesSchema,
    measurements: measurementsSchemaFor(fields),
  });
}
export type ProfileData = z.output<ReturnType<typeof profileSchemaFor>>;

/** The form's raw values: inputs hold strings until the schema turns them into numbers. */
export interface ProfileFormValues {
  garmentCode: string;
  label: string;
  notes: string;
  measurements: Record<string, string | number>;
}

/** The :id in /api/profiles/:id. */
export const profileIdSchema = z.coerce
  .number({ error: 'Profile id must be a number' })
  .int('Profile id must be a whole number')
  .positive('Profile id must be a whole number')
  .max(MAX_ID, 'Profile id is too large');

/** ?garment= on GET /api/customers/:id/profiles. Empty means every garment. */
export const profileGarmentFilterSchema = z.union([z.literal(''), garmentCodeSchema]);

// ---------------------------------------------------------------------------
// What the API and the services return (camelCase)
// ---------------------------------------------------------------------------

export interface MeasurementProfile {
  id: number;
  customerId: number;
  garmentCode: string;
  garmentName: string;
  /** The garment's current field list, for labels and units. */
  fieldDefinitions: FieldDefinition[];
  label: string;
  measurements: Record<string, number>;
  notes: string | null;
  takenAt: string;
  updatedAt: string;
  /** The newest profile for this garment + label; older ones are history. */
  isLatest: boolean;
}

/** 15.5 -> "15.5 in", 40 -> "40 in", missing -> "—". */
export function formatMeasurement(value: number | undefined, unit: 'in' | 'cm' = 'in'): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—';
  return `${Number(value.toFixed(2))} ${unit}`;
}
