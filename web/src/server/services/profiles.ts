// profiles service [B]
//
// Measurement profiles: one customer can have several per garment ("Self",
// "Son") and is re-measured over time. Taking new measurements adds a new
// dated profile, so the old ones stay as history; PUT /api/profiles/:id only
// corrects a profile (a typo, a note). Orders copy the measurements onto the
// order item when booked, so correcting a profile never changes a booked order.
//
// The `measurements` JSONB is validated with profileSchemaFor() against the
// garment's live field list from garment_types (the owner can change it in
// Settings): the same schema the measurement form uses in the browser.
// Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import { db } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import { getCustomer } from '@/server/services/customers';
import {
  profileSchemaFor,
  type MeasurementProfile,
  type NewProfileBase,
  type ProfileData,
  type UpdateProfileBase,
} from '@/lib/validators/garments';
import type { FieldDefinition } from '@/lib/validators/shop';

// ---------------------------------------------------------------------------
// Rows (snake_case, as Postgres returns them) and the camelCase mapper
// ---------------------------------------------------------------------------

interface ProfileRow {
  id: number;
  customer_id: number;
  garment_code: string;
  garment_name: string;
  field_definitions: FieldDefinition[];
  label: string;
  measurements: Record<string, number>;
  notes: string | null;
  taken_at: Date;
  updated_at: Date;
  is_latest: boolean;
}

/**
 * is_latest: no newer profile exists for the same customer, garment and label
 * (case-insensitive, so "son" and "Son" are one person).
 * `source` is a constant table or CTE name, never user input.
 */
const profileSelect = (source: 'measurement_profiles' | 'saved') => `
  SELECT mp.id, mp.customer_id, mp.garment_code, g.name AS garment_name, g.field_definitions,
         mp.label, mp.measurements, mp.notes, mp.taken_at, mp.updated_at,
         NOT EXISTS (
           SELECT 1 FROM measurement_profiles newer
            WHERE newer.customer_id = mp.customer_id
              AND newer.garment_code = mp.garment_code
              AND lower(newer.label) = lower(mp.label)
              AND (newer.taken_at, newer.id) > (mp.taken_at, mp.id)
         ) AS is_latest
    FROM ${source} mp
    JOIN garment_types g ON g.code = mp.garment_code`;
const PROFILE_SELECT = profileSelect('measurement_profiles');
/** Reads back the row written by a `WITH saved AS (INSERT/UPDATE ... RETURNING *)`, in the same trip. */
const SAVED_SELECT = profileSelect('saved');

const toProfile = (r: ProfileRow): MeasurementProfile => ({
  id: r.id,
  customerId: r.customer_id,
  garmentCode: r.garment_code,
  garmentName: r.garment_name,
  fieldDefinitions: r.field_definitions,
  label: r.label,
  measurements: r.measurements,
  notes: r.notes,
  takenAt: r.taken_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
  isLatest: r.is_latest,
});

// ---------------------------------------------------------------------------
// Validation against the garment's live field list
// ---------------------------------------------------------------------------

interface GarmentFields {
  code: string;
  name: string;
  field_definitions: FieldDefinition[];
  is_active: boolean;
}

async function loadGarment(code: string): Promise<GarmentFields> {
  const { rows } = await db.query<GarmentFields>(
    'SELECT code, name, field_definitions, is_active FROM garment_types WHERE code = $1',
    [code],
  );
  if (!rows[0]) {
    throw AppError.badRequest('Unknown garment type', [{ path: 'garmentCode', message: 'Unknown garment type' }], 'UNKNOWN_GARMENT');
  }
  return rows[0];
}

/**
 * Runs profileSchemaFor(fields) on the body. Failures become a 400 whose
 * details carry paths like "measurements.chest", which the form maps back
 * onto the right input.
 */
export function validateProfile(fields: readonly FieldDefinition[], input: unknown): ProfileData {
  const result = profileSchemaFor(fields).safeParse(input);
  if (result.success) return result.data;
  const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  throw AppError.badRequest(details[0]?.message ?? 'Invalid measurements', details);
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

/**
 * Every profile of one customer, newest first; `garment` narrows it to one
 * garment type. 404 if the customer doesn't exist.
 */
export async function listProfiles(customerId: number, garment = ''): Promise<MeasurementProfile[]> {
  // Side by side, not one after the other: each trip to the database takes about 250 ms.
  const profiles = db.query<ProfileRow>(
    `${PROFILE_SELECT}
      WHERE mp.customer_id = $1 AND ($2 = '' OR mp.garment_code = $2)
      ORDER BY mp.taken_at DESC, mp.id DESC`,
    [customerId, garment],
  );
  const [, { rows }] = await Promise.all([getCustomer(customerId), profiles]);
  return rows.map(toProfile);
}

/** One profile, or 404. Route Handlers use customerId for the ownership check. */
export async function getProfile(id: number): Promise<MeasurementProfile> {
  const { rows } = await db.query<ProfileRow>(`${PROFILE_SELECT} WHERE mp.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Measurement profile not found', 'PROFILE_NOT_FOUND');
  return toProfile(rows[0]);
}

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------

/**
 * Takes new measurements: always a new dated row, so earlier profiles for the
 * same garment and label stay as history.
 * 404 unknown customer | 400 unknown garment or bad measurements | 422 garment switched off
 */
export async function createProfile(customerId: number, input: NewProfileBase): Promise<MeasurementProfile> {
  // Side by side (each trip to the database takes about 250 ms), but the
  // customer's 404 is still reported first if both are wrong.
  const garmentLookup = loadGarment(input.garmentCode);
  garmentLookup.catch(() => {}); // handled by the await below, unless the customer check throws first
  await getCustomer(customerId);
  const garment = await garmentLookup;
  if (!garment.is_active) {
    throw AppError.unprocessable('GARMENT_INACTIVE', `${garment.name} is switched off in Settings`);
  }
  const data = validateProfile(garment.field_definitions, input);

  const { rows } = await db.query<ProfileRow>(
    `WITH saved AS (
       INSERT INTO measurement_profiles (customer_id, garment_code, label, measurements, notes)
       VALUES ($1, $2, $3, $4::jsonb, $5)
       RETURNING *
     )
     ${SAVED_SELECT}`,
    [customerId, garment.code, data.label, JSON.stringify(data.measurements), data.notes],
  );
  return toProfile(rows[0]!);
}

/**
 * Corrects a profile in place (PUT replaces label, notes and measurements;
 * sending the same body twice gives the same result). taken_at is kept: it is
 * still the day the customer was measured.
 */
export async function updateProfile(profile: MeasurementProfile, input: UpdateProfileBase): Promise<MeasurementProfile> {
  const data = validateProfile(profile.fieldDefinitions, input);
  const { rows } = await db.query<ProfileRow>(
    `WITH saved AS (
       UPDATE measurement_profiles
          SET label = $1, measurements = $2::jsonb, notes = $3
        WHERE id = $4
        RETURNING *
     )
     ${SAVED_SELECT}`,
    [data.label, JSON.stringify(data.measurements), data.notes, profile.id],
  );
  if (!rows[0]) throw AppError.notFound('Measurement profile not found', 'PROFILE_NOT_FOUND');
  return toProfile(rows[0]);
}
