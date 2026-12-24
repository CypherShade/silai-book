// profiles service [B]
//
// The database is replaced with a mock that answers each query in turn, so
// these tests check that the JSONB measurements are validated against the
// garment's live field list before anything is written, and that every
// query is parameterized.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
vi.mock('@/server/db', () => ({ db: { query } }));
vi.mock('@/server/services/customers', () => ({ getCustomer: vi.fn() }));

import { createProfile, listProfiles, updateProfile, validateProfile } from '@/server/services/profiles';
import { getCustomer } from '@/server/services/customers';
import { AppError } from '@/server/http/AppError';
import { GARMENT_CATALOGUE, type MeasurementProfile } from '@/lib/validators/garments';

const kurtaFields = [...GARMENT_CATALOGUE.kurta.fields];
const measurements = { length: 40, chest: 40, waist: 36, shoulder: 18, sleeve: 24, collar: 15.5, cuff: 9 };
const row = {
  id: 10,
  customer_id: 3,
  garment_code: 'kurta',
  garment_name: 'Kurta',
  field_definitions: kurtaFields,
  label: 'Self',
  measurements,
  notes: null,
  taken_at: new Date('2026-12-19T10:00:00Z'),
  updated_at: new Date('2026-12-19T10:00:00Z'),
  is_latest: true,
};
const garmentRow = { code: 'kurta', name: 'Kurta', field_definitions: kurtaFields, is_active: true };

beforeEach(() => {
  query.mockReset();
  vi.mocked(getCustomer).mockReset().mockResolvedValue({
    id: 3,
    name: 'Ali',
    phone: '03001234567',
    isWalkIn: true,
    isActive: true,
    createdAt: '2026-12-19T10:00:00.000Z',
  });
});

/** Thrown AppError, for checking status and details. */
async function caught(p: Promise<unknown>): Promise<AppError> {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AppError);
  return err as AppError;
}

describe('validateProfile', () => {
  it('returns numbers and fills defaults', () => {
    expect(validateProfile(kurtaFields, { measurements: { ...measurements, chest: '40' } })).toEqual({
      label: 'Self',
      notes: null,
      measurements,
    });
  });

  it('400 with paths like measurements.chest', async () => {
    const err = await caught(Promise.resolve().then(() => validateProfile(kurtaFields, { measurements: { chest: 0 } })));
    expect(err.status).toBe(400);
    const paths = (err.details as { path: string }[]).map((d) => d.path);
    expect(paths).toContain('measurements.chest');
    expect(paths).toContain('measurements.length');
  });
});

describe('createProfile', () => {
  it('inserts a new dated row with the JSONB as a parameter', async () => {
    query
      .mockResolvedValueOnce({ rows: [garmentRow] }) // garment
      .mockResolvedValueOnce({ rows: [row] }); // insert and read back, in one query

    const saved = await createProfile(3, { garmentCode: 'kurta', label: 'Self', notes: null, measurements });

    expect(saved).toMatchObject({ id: 10, customerId: 3, garmentName: 'Kurta', isLatest: true, measurements });
    expect(query).toHaveBeenCalledTimes(2);
    const [sql, params] = query.mock.calls[1]!;
    expect(sql).toMatch(/INSERT INTO measurement_profiles/);
    expect(sql).not.toContain('40');
    expect(params).toEqual([3, 'kurta', 'Self', JSON.stringify(measurements), null]);
  });

  it('validates against the live field list from garment_types, not the catalogue', async () => {
    // The owner added a "daman" field to kurta in Settings.
    const liveFields = [...kurtaFields, { key: 'daman', label: 'Daman', unit: 'in' as const }];
    query.mockResolvedValueOnce({ rows: [{ ...garmentRow, field_definitions: liveFields }] });

    const err = await caught(createProfile(3, { garmentCode: 'kurta', label: 'Self', notes: null, measurements }));

    expect(err.status).toBe(400);
    expect(err.details).toEqual([{ path: 'measurements.daman', message: 'Enter daman' }]);
    expect(query).toHaveBeenCalledTimes(1); // nothing written
  });

  it('400 for an unknown garment, 422 for a switched-off one', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const unknown = await caught(createProfile(3, { garmentCode: 'kilt', label: 'Self', notes: null, measurements }));
    expect([unknown.status, unknown.code]).toEqual([400, 'UNKNOWN_GARMENT']);

    query.mockResolvedValueOnce({ rows: [{ ...garmentRow, is_active: false }] });
    const inactive = await caught(createProfile(3, { garmentCode: 'kurta', label: 'Self', notes: null, measurements }));
    expect([inactive.status, inactive.code]).toEqual([422, 'GARMENT_INACTIVE']);
  });

  it('404 when the customer does not exist (nothing written)', async () => {
    vi.mocked(getCustomer).mockRejectedValue(AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND'));
    query.mockResolvedValueOnce({ rows: [] }); // the garment is unknown too: the customer's 404 comes first
    const err = await caught(createProfile(99, { garmentCode: 'kurta', label: 'Self', notes: null, measurements }));
    expect(err.status).toBe(404);
    expect(query.mock.calls.some(([sql]) => /INSERT/.test(sql as string))).toBe(false);
  });
});

describe('updateProfile', () => {
  const existing: MeasurementProfile = {
    id: 10,
    customerId: 3,
    garmentCode: 'kurta',
    garmentName: 'Kurta',
    fieldDefinitions: kurtaFields,
    label: 'Self',
    measurements,
    notes: null,
    takenAt: '2026-12-19T10:00:00.000Z',
    updatedAt: '2026-12-19T10:00:00.000Z',
    isLatest: true,
  };

  it('replaces label, notes and measurements by id, keeping taken_at', async () => {
    query.mockResolvedValueOnce({ rows: [{ ...row, notes: 'Loose' }] });

    const saved = await updateProfile(existing, { label: 'Self', notes: 'Loose', measurements: { ...measurements, chest: 41 } });

    expect(saved.notes).toBe('Loose');
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0]!;
    expect(sql).toMatch(/UPDATE measurement_profiles/);
    expect(sql).not.toMatch(/taken_at\s*=/);
    expect(params).toEqual(['Self', JSON.stringify({ ...measurements, chest: 41 }), 'Loose', 10]);
  });

  it('refuses a key from another garment', async () => {
    const err = await caught(updateProfile(existing, { label: 'Self', notes: null, measurements: { ...measurements, pancha: 8 } }));
    expect(err.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('listProfiles', () => {
  it('filters by customer and optional garment with parameters', async () => {
    query.mockResolvedValueOnce({ rows: [row] });
    const list = await listProfiles(3, 'kurta');
    expect(list).toHaveLength(1);
    expect(query.mock.calls[0]![1]).toEqual([3, 'kurta']);
  });
});
