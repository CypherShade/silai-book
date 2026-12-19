// Zod: order booking [B]: the schema the New Order form and POST /api/orders share.

import { describe, expect, it } from 'vitest';
import {
  addDays,
  capacityQuerySchema,
  createOrderSchema,
  daysBetween,
  idempotencyKeySchema,
  monthRange,
  orderTotal,
} from '@/lib/validators/order';

const valid = {
  customerId: 3,
  dueDate: '2026-12-24',
  items: [
    { garmentCode: 'kurta', price: 2500 },
    { garmentCode: 'pant', profileId: 7, price: 2000, fabricNote: '  ' },
  ],
};

describe('createOrderSchema', () => {
  it('fills defaults: no profile, no note, no advance, no notes', () => {
    expect(createOrderSchema.parse(valid)).toEqual({
      customerId: 3,
      dueDate: '2026-12-24',
      items: [
        { garmentCode: 'kurta', profileId: null, price: 2500, fabricNote: null },
        { garmentCode: 'pant', profileId: 7, price: 2000, fabricNote: null },
      ],
      advance: { amount: 0, method: 'cash' },
      notes: null,
    });
  });

  it('needs 1 to 20 pieces', () => {
    expect(createOrderSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
    const many = Array.from({ length: 21 }, () => ({ garmentCode: 'kurta', price: 100 }));
    expect(createOrderSchema.safeParse({ ...valid, items: many }).success).toBe(false);
  });

  it('refuses an advance above the total, negative or fractional money, a NaN price', () => {
    const issue = (v: unknown) => createOrderSchema.safeParse(v).error?.issues[0];
    expect(issue({ ...valid, advance: { amount: 4501, method: 'cash' } })).toMatchObject({
      path: ['advance', 'amount'],
      message: "Advance can't be more than the order total",
    });
    expect(createOrderSchema.safeParse({ ...valid, advance: { amount: 4500, method: 'easypaisa' } }).success).toBe(true);
    expect(issue({ ...valid, items: [{ garmentCode: 'kurta', price: -1 }] })?.path).toEqual(['items', 0, 'price']);
    expect(issue({ ...valid, items: [{ garmentCode: 'kurta', price: 99.5 }] })?.message).toBe('Price must be whole rupees');
    expect(issue({ ...valid, items: [{ garmentCode: 'kurta', price: Number.NaN }] })?.path).toEqual(['items', 0, 'price']);
  });

  it('refuses an unknown payment method, a bad date and a bad garment code', () => {
    expect(createOrderSchema.safeParse({ ...valid, advance: { amount: 10, method: 'bitcoin' } }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...valid, dueDate: '2026-02-30' }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...valid, items: [{ garmentCode: 'Kurta!', price: 1 }] }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...valid, customerId: 0 }).success).toBe(false);
  });
});

describe('idempotencyKeySchema', () => {
  it('takes a UUID, refuses short, long or odd keys', () => {
    expect(idempotencyKeySchema.parse('3b241101-e2bb-4255-8caf-4136c566a962')).toBe('3b241101-e2bb-4255-8caf-4136c566a962');
    for (const bad of ['abc', 'x'.repeat(101), 'has space here', "quote'key1"]) {
      expect(idempotencyKeySchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe('capacity window and date helpers', () => {
  it('capacityQuerySchema allows up to 62 days, in order', () => {
    expect(capacityQuerySchema.safeParse({ from: '2026-12-01', to: '2026-12-31' }).success).toBe(true);
    expect(capacityQuerySchema.safeParse({ from: '2026-12-01', to: '2027-01-31' }).success).toBe(true);
    expect(capacityQuerySchema.safeParse({ from: '2026-12-01', to: '2027-02-01' }).success).toBe(false);
    expect(capacityQuerySchema.safeParse({ from: '2026-12-02', to: '2026-12-01' }).success).toBe(false);
  });

  it('date helpers do not shift across months or leap years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(orderTotal([{ price: 2500 }, { price: 2000 }, { price: Number.NaN }])).toBe(4500);
  });
});
