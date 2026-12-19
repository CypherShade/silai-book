// Garment catalogue + measurement schemas [B]
//
// The same schemas run in the measurement form and in the Route Handlers, so
// these tests pin down what both sides accept.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  GARMENT_CATALOGUE,
  GARMENT_CODES,
  formatMeasurement,
  garmentMeasurementSchemas,
  measurementsSchemaFor,
  newProfileBaseSchema,
  profileGarmentFilterSchema,
  profileIdSchema,
  profileSchemaFor,
  updateProfileBaseSchema,
} from '@/lib/validators/garments';
import { garmentTypeSchema } from '@/lib/validators/shop';

/** The GARMENTS list in seeds/seed.ts as { code: [[key, label], ...] }, read as text (the seed runs on import). */
function seedGarments(): Record<string, [string, string][]> {
  const src = readFileSync(fileURLToPath(new URL('../seeds/seed.ts', import.meta.url)), 'utf8');
  const list = src.slice(src.indexOf('const GARMENTS'), src.indexOf('\n];', src.indexOf('const GARMENTS')));
  const out: Record<string, [string, string][]> = {};
  for (const block of list.split(/\bcode: /).slice(1)) {
    const code = /^'([a-z_]+)'/.exec(block)?.[1];
    if (!code) continue;
    out[code] = [...block.matchAll(/\['([a-z_]+)', '([^']+)', [\d.]+\]/g)].map((m) => [m[1]!, m[2]!]);
  }
  return out;
}

const kurta = GARMENT_CATALOGUE.kurta.fields;
const kurtaValues = { length: 40, chest: 40, waist: 36, shoulder: 18, sleeve: 24, collar: 15.5, cuff: 9 };

describe('GARMENT_CATALOGUE', () => {
  it('matches the garment rows in seeds/seed.ts (codes, field keys, labels, order)', () => {
    const seed = seedGarments();
    expect(Object.keys(seed)).toEqual([...GARMENT_CODES]);
    for (const code of GARMENT_CODES) {
      expect(GARMENT_CATALOGUE[code].fields.map((f) => [f.key, f.label])).toEqual(seed[code]);
    }
  });

  it('every catalogue garment would pass the owner settings schema', () => {
    for (const code of GARMENT_CODES) {
      const g = GARMENT_CATALOGUE[code];
      const parsed = garmentTypeSchema.safeParse({
        name: g.name,
        fieldDefinitions: g.fields,
        customerPrice: 1000,
        karigarRate: 500,
      });
      expect(parsed.success, code).toBe(true);
    }
  });

  it('each garment has its own field list', () => {
    expect(GARMENT_CATALOGUE.shalwar_kameez.fields.map((f) => f.key)).toContain('pancha');
    expect(GARMENT_CATALOGUE.kurta.fields.map((f) => f.key)).not.toContain('pancha');
    expect(GARMENT_CATALOGUE.pant.fields.map((f) => f.key)).toEqual(['length', 'waist', 'hip', 'thigh', 'knee', 'bottom']);
  });
});

describe('measurementsSchemaFor', () => {
  const schema = measurementsSchemaFor(kurta);

  it('accepts numbers and the strings an input gives, returning numbers', () => {
    const asStrings = Object.fromEntries(Object.entries(kurtaValues).map(([k, v]) => [k, ` ${v} `]));
    expect(schema.parse(asStrings)).toEqual(kurtaValues);
    expect(schema.parse(kurtaValues)).toEqual(kurtaValues);
  });

  it('requires every field of the garment, with its label in the message', () => {
    const missing: Record<string, unknown> = { ...kurtaValues, waist: '' };
    delete missing.chest;
    const r = schema.safeParse(missing);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['chest', 'Enter chest'],
      ['waist', 'Enter waist'],
    ]);
  });

  it('refuses a key the garment does not have (e.g. pancha on a kurta)', () => {
    const r = schema.safeParse({ ...kurtaValues, pancha: 8 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/pancha/);
  });

  it.each([
    ['zero', 0, 'Chest must be more than 0'],
    ['negative', -2, 'Chest must be more than 0'],
    ['too large', 121, "Chest can't be more than 120 in"],
    ['three decimals', 40.125, 'Chest: use at most 2 decimals (e.g. 15.25)'],
    ['text', 'forty', 'Chest must be a number'],
    ['boolean', true, 'Chest must be a number'],
  ])('rejects a %s value', (_name, chest, message) => {
    const r = schema.safeParse({ ...kurtaValues, chest });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ path: ['chest'], message });
  });

  it('allows larger values for centimetre fields', () => {
    const cm = measurementsSchemaFor([{ key: 'length', label: 'Length', unit: 'cm' }]);
    expect(cm.parse({ length: 112.5 })).toEqual({ length: 112.5 });
    expect(cm.safeParse({ length: 301 }).success).toBe(false);
  });

  it('refuses something that is not an object', () => {
    expect(schema.safeParse([40, 36]).success).toBe(false);
    expect(schema.safeParse(null).success).toBe(false);
  });

  it('static schemas exist for every catalogue garment', () => {
    expect(Object.keys(garmentMeasurementSchemas)).toEqual([...GARMENT_CODES]);
    expect(garmentMeasurementSchemas.kurta.safeParse(kurtaValues).success).toBe(true);
    expect(garmentMeasurementSchemas.waistcoat.safeParse(kurtaValues).success).toBe(false);
  });
});

describe('profile schemas', () => {
  it('profileSchemaFor defaults the label to Self and empty notes to null', () => {
    expect(profileSchemaFor(kurta).parse({ measurements: kurtaValues, notes: '   ' })).toEqual({
      label: 'Self',
      notes: null,
      measurements: kurtaValues,
    });
  });

  it('trims label and notes and limits their length', () => {
    const ok = profileSchemaFor(kurta).parse({ label: '  Son ', notes: ' Loose fit ', measurements: kurtaValues });
    expect(ok).toMatchObject({ label: 'Son', notes: 'Loose fit' });
    expect(profileSchemaFor(kurta).safeParse({ label: 'x'.repeat(41), measurements: kurtaValues }).success).toBe(false);
    expect(profileSchemaFor(kurta).safeParse({ notes: 'x'.repeat(501), measurements: kurtaValues }).success).toBe(false);
  });

  it('the first-pass body schemas check the garment code and the object shape only', () => {
    expect(newProfileBaseSchema.safeParse({ garmentCode: 'kurta', measurements: { anything: 1 } }).success).toBe(true);
    expect(newProfileBaseSchema.safeParse({ garmentCode: 'Kurta!', measurements: {} }).success).toBe(false);
    expect(newProfileBaseSchema.safeParse({ garmentCode: 'kurta', measurements: 'chest 40' }).success).toBe(false);
    expect(updateProfileBaseSchema.parse({ garmentCode: 'pant', measurements: {} })).not.toHaveProperty('garmentCode');
  });

  it('ids and the garment filter', () => {
    expect(profileIdSchema.parse('12')).toBe(12);
    for (const bad of ['abc', '0', '-1', '1.5']) expect(profileIdSchema.safeParse(bad).success).toBe(false);
    expect(profileGarmentFilterSchema.parse('')).toBe('');
    expect(profileGarmentFilterSchema.parse('kurta')).toBe('kurta');
    expect(profileGarmentFilterSchema.safeParse("kurta' OR 1=1").success).toBe(false);
  });

  it('formatMeasurement', () => {
    expect(formatMeasurement(15.5)).toBe('15.5 in');
    expect(formatMeasurement(40)).toBe('40 in');
    expect(formatMeasurement(112, 'cm')).toBe('112 cm');
    expect(formatMeasurement(undefined)).toBe('—');
  });
});
