// Zod schemas shared by forms and Route Handlers [A]
import { describe, expect, it } from 'vitest';
import { changePasswordSchema, loginSchema, phoneSchema, registerSchema } from '@/lib/validators/auth';
import { closedDateSchema, garmentTypeSchema, isoDateSchema, shopSchema } from '@/lib/validators/shop';

describe('phoneSchema', () => {
  it.each([
    ['03001234567', '03001234567'],
    ['0300 1234567', '03001234567'],
    ['0300-1234567', '03001234567'],
    ['+92 300 1234567', '03001234567'],
    ['923001234567', '03001234567'],
    ['  03001234567  ', '03001234567'],
  ])('normalises %j to %s', (input, expected) => {
    expect(phoneSchema.parse(input)).toBe(expected);
  });

  it.each(['12345', '0300123456', '030012345678', '04001234567', 'abcdefghijk', ''])('rejects %j', (input) => {
    expect(phoneSchema.safeParse(input).success).toBe(false);
  });
});

describe('auth schemas', () => {
  it('login accepts any non-empty password', () => {
    expect(loginSchema.safeParse({ phone: '03001234567', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ phone: '03001234567', password: '' }).success).toBe(false);
  });

  it('register enforces name and password length', () => {
    const ok = { name: 'Ali Raza', phone: '03001234567', password: 'longenough' };
    expect(registerSchema.safeParse(ok).success).toBe(true);
    expect(registerSchema.safeParse({ ...ok, name: ' A ' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, password: 'short' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, password: 'x'.repeat(73) }).success).toBe(false); // bcrypt limit
  });

  it('change password must actually change it', () => {
    const r = changePasswordSchema.safeParse({ currentPassword: 'same-password', newPassword: 'same-password' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['newPassword']);
  });
});

describe('shop schemas', () => {
  it('shop turns empty optional strings into null', () => {
    expect(shopSchema.parse({ name: 'Rafiq Tailors', phone: '', address: '  ', dailyCapacity: 12 })).toEqual({
      name: 'Rafiq Tailors',
      phone: null,
      address: null,
      dailyCapacity: 12,
    });
  });

  it('shop rejects negative or fractional capacity', () => {
    expect(shopSchema.safeParse({ name: 'Shop', dailyCapacity: -1 }).success).toBe(false);
    expect(shopSchema.safeParse({ name: 'Shop', dailyCapacity: 2.5 }).success).toBe(false);
  });

  const garment = {
    name: 'Kurta',
    fieldDefinitions: [{ key: 'length', label: 'Length' }],
    customerPrice: 1800,
    karigarRate: 600,
  };

  it('garment type fills defaults', () => {
    const parsed = garmentTypeSchema.parse(garment);
    expect(parsed.isActive).toBe(true);
    expect(parsed.fieldDefinitions[0]?.unit).toBe('in');
  });

  it('karigar rate may not exceed the customer price', () => {
    const r = garmentTypeSchema.safeParse({ ...garment, karigarRate: 1801 });
    expect(r.error?.issues[0]?.path).toEqual(['karigarRate']);
  });

  it('measurement field keys must be unique', () => {
    const r = garmentTypeSchema.safeParse({
      ...garment,
      fieldDefinitions: [{ key: 'length', label: 'A' }, { key: 'length', label: 'B' }],
    });
    expect(r.success).toBe(false);
  });

  it.each(['2026-12-18', '2028-02-29'])('accepts real date %s', (d) => {
    expect(isoDateSchema.safeParse(d).success).toBe(true);
  });

  it.each(['2026-02-30', '2027-02-29', '2026-13-01', '18-12-2026', '2026-1-5'])('rejects %s', (d) => {
    expect(isoDateSchema.safeParse(d).success).toBe(false);
  });

  it('closed date reason is optional', () => {
    expect(closedDateSchema.parse({ date: '2026-12-25' })).toEqual({ date: '2026-12-25', reason: null });
  });
});
