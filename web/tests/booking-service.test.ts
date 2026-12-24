// booking service [B]
//
// The database is replaced with a fake that answers each query by what it
// asks for, so these tests walk the booking transaction step by step:
// capacity lock and check (409), order + items + history + advance inserts,
// Idempotency-Key replays, releaseCapacity(), the order list and one order. They also check that user
// input only ever travels as $1, $2 parameters.

import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  sql: string;
  params: unknown[];
}

const state = vi.hoisted(() => ({
  calls: [] as { sql: string; params: unknown[] }[],
  day: { capacity: 10, booked_pieces: 0 },
  closed: null as null | { reason: string | null },
  customer: { id: 3, is_active: true } as { id: number; is_active: boolean } | null,
  pastDue: false,
  profiles: [] as { id: number; customer_id: number; garment_code: string; measurements: Record<string, number> }[],
  existingOrderId: null as number | null,
  /** When set, successive idempotency lookups answer these ids in turn. */
  lookups: [] as (number | null)[],
  insertError: null as unknown,
  orderMissing: false,
  inTransaction: false,
}));

function answer(sql: string, params: unknown[] = []) {
  state.calls.push({ sql, params });
  const rows = (r: unknown[]) => Promise.resolve({ rows: r, rowCount: r.length });
  if (sql.includes('WHERE idempotency_key')) {
    const id = state.lookups.length ? state.lookups.shift() : state.existingOrderId;
    return rows(id ? [{ id }] : []);
  }
  if (sql.includes('FROM users WHERE id')) return rows(state.customer ? [state.customer] : []);
  if (sql.includes('AS too_far')) return rows([{ past: state.pastDue, too_far: false }]);
  if (sql.includes('FROM garment_types WHERE code')) {
    return rows([
      { code: 'kurta', name: 'Kurta', is_active: true, karigar_rate: 600 },
      { code: 'pant', name: 'Pant', is_active: true, karigar_rate: 400 },
    ]);
  }
  if (sql.includes('FROM measurement_profiles WHERE id')) return rows(state.profiles);
  if (sql.includes('FOR UPDATE')) return rows([{ ...state.day }]);
  if (sql.includes('FROM closed_dates WHERE date')) return rows(state.closed ? [state.closed] : []);
  if (sql.startsWith('UPDATE day_capacity SET booked_pieces = booked_pieces +')) {
    state.day.booked_pieces += params[1] as number;
    return rows([]);
  }
  if (sql.includes('INSERT INTO orders')) {
    if (state.insertError) return Promise.reject(state.insertError);
    return rows([{ id: 55 }]);
  }
  if (sql.includes('SET booked_pieces = GREATEST(0')) {
    state.day.booked_pieces = Math.max(0, state.day.booked_pieces - (params[1] as number));
    return rows([{ booked_pieces: state.day.booked_pieces }]);
  }
  if (sql.includes('FROM orders o') && sql.includes('WHERE o.id = $1')) return rows(state.orderMissing ? [] : [summaryRow(params[0] as number)]);
  if (sql.includes('FROM orders o') && sql.includes('LIMIT')) return rows([summaryRow(55), summaryRow(56)]);
  if (sql.includes('oi.order_id = ANY')) return rows([{ ...itemRow, order_id: 55 }, { ...pantRow, order_id: 55 }]);
  if (sql.includes('FROM order_items oi')) return rows([itemRow, pantRow]);
  if (sql.includes("kind = 'advance'")) return rows([{ amount: 1000, method: 'cash' }]);
  if (sql.includes('generate_series')) {
    return rows([
      { date: '2026-12-24', capacity: 10, booked: 7, closed: false, closed_reason: null, past: false, today: '2026-12-19' },
      { date: '2026-12-25', capacity: 10, booked: 0, closed: true, closed_reason: 'Quaid Day', past: false, today: '2026-12-19' },
      { date: '2026-12-18', capacity: 10, booked: 2, closed: false, closed_reason: null, past: true, today: '2026-12-19' },
    ]);
  }
  return rows([]);
}

const summaryRow = (id: number) => ({
  id,
  order_no: 'SB-1042',
  customer_id: 3,
  customer_name: 'b-Ali',
  customer_phone: '03009990001',
  booked_on: '2026-12-19',
  due_date: '2026-12-24',
  status: 'booked',
  pieces: 2,
  total: 4500,
  paid: 1000,
  notes: null,
  created_at: new Date('2026-12-19T10:00:00Z'),
});
const itemRow = {
  id: 1,
  garment_code: 'kurta',
  garment_name: 'Kurta',
  profile_id: 10,
  profile_label: 'Self',
  measurements: { chest: 40 },
  price: 2500,
  design_notes: 'Own cloth',
  status: 'booked',
  karigar_id: 2 as number | null,
  karigar_name: 'b-Karigar' as string | null,
};
const pantRow = { ...itemRow, id: 2, garment_code: 'pant', garment_name: 'Pant', price: 2000, karigar_id: null, karigar_name: null };

vi.mock('@/server/db', () => ({
  SQL_TODAY: `(now() AT TIME ZONE 'Asia/Karachi')::date`,
  db: { query: (sql: string, params?: unknown[]) => answer(sql, params) },
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
    state.inTransaction = true;
    const before = { ...state.day };
    try {
      return await fn({ query: (sql: string, params?: unknown[]) => answer(sql, params) });
    } catch (err) {
      state.day = before; // ROLLBACK
      throw err;
    } finally {
      state.inTransaction = false;
    }
  },
}));

import { createOrder, getCapacity, getOrder, listOrders, releaseCapacity } from '@/server/services/booking';
import { AppError } from '@/server/http/AppError';
import type { CreateOrderData } from '@/lib/validators/order';
import type { SessionUser } from '@/lib/validators/auth';
import type { Queryable } from '@/server/db';

const owner: SessionUser = { id: 1, name: 'Owner', role: 'owner' };
const KEY = 'b-key-0001';

const input = (over: Partial<CreateOrderData> = {}): CreateOrderData => ({
  customerId: 3,
  dueDate: '2026-12-24',
  items: [
    { garmentCode: 'kurta', profileId: 10, price: 2500, fabricNote: 'Own cloth' },
    { garmentCode: 'pant', profileId: null, price: 2000, fabricNote: null },
  ],
  advance: { amount: 1000, method: 'cash' },
  notes: null,
  ...over,
});

const find = (part: string): Call | undefined => state.calls.find((c) => c.sql.includes(part));

async function caught(p: Promise<unknown>): Promise<AppError> {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AppError);
  return err as AppError;
}

beforeEach(() => {
  state.calls = [];
  state.day = { capacity: 10, booked_pieces: 0 };
  state.closed = null;
  state.customer = { id: 3, is_active: true };
  state.pastDue = false;
  state.profiles = [{ id: 10, customer_id: 3, garment_code: 'kurta', measurements: { chest: 40, waist: 36 } }];
  state.existingOrderId = null;
  state.lookups = [];
  state.insertError = null;
  state.orderMissing = false;
});

describe('createOrder: the booking transaction', () => {
  it('locks the day, adds the pieces, writes order, items, history and advance', async () => {
    const { order, replayed } = await createOrder(input(), owner, KEY);

    expect(replayed).toBe(false);
    expect(order).toMatchObject({ id: 55, orderNo: 'SB-1042', total: 4500, paid: 1000, balance: 3500 });
    expect(state.day.booked_pieces).toBe(2);

    // Steps in the order the spec gives them.
    const sqls = state.calls.map((c) => c.sql);
    const at = (part: string) => sqls.findIndex((s) => s.includes(part));
    expect(at('INSERT INTO day_capacity')).toBeLessThan(at('FOR UPDATE'));
    expect(at('FOR UPDATE')).toBeLessThan(at('FROM closed_dates'));
    expect(at('FROM closed_dates')).toBeLessThan(at('booked_pieces = booked_pieces +'));
    expect(at('booked_pieces = booked_pieces +')).toBeLessThan(at('INSERT INTO orders'));
    // Order, items, history and advance are one statement.
    const write = find('INSERT INTO orders')!;
    for (const table of ['order_items', 'order_status_history', 'payments']) {
      expect(write.sql).toContain(`INSERT INTO ${table}`);
    }

    // Order row: total from the items, the key stored, created_by the owner.
    expect(write.params.slice(0, 6)).toEqual([3, '2026-12-24', 4500, null, KEY, 1]);
    // Items: one row per piece, measurements copied from the profile, karigar rate from Settings.
    expect(write.params.slice(6, 12)).toEqual([
      ['kurta', 'pant'],
      [10, null],
      [JSON.stringify({ chest: 40, waist: 36 }), '{}'],
      [2500, 2000],
      [600, 400],
      ['Own cloth', null],
    ]);
    expect(write.params.slice(12)).toEqual([1000, 'cash']);
  });

  it('never puts user input into the SQL text', async () => {
    await createOrder(input({ notes: "x'); DROP TABLE orders; --" }), owner, KEY);
    for (const c of state.calls) {
      expect(c.sql).not.toContain('DROP TABLE');
      expect(c.sql).not.toContain(KEY);
      expect(c.sql).not.toContain('2026-12-24');
    }
  });

  it('skips the payment row when there is no advance', async () => {
    await createOrder(input({ advance: { amount: 0, method: 'cash' } }), owner, KEY);
    const write = find('INSERT INTO payments')!;
    expect(write.sql).toContain('WHERE $13::int > 0');
    expect(write.params[12]).toBe(0);
  });

  it('409 DAY_FULL when the pieces do not fit, and books nothing', async () => {
    state.day = { capacity: 10, booked_pieces: 9 };
    const err = await caught(createOrder(input(), owner, KEY));

    expect(err.status).toBe(409);
    expect(err.code).toBe('DAY_FULL');
    expect(err.details).toEqual({ date: '2026-12-24', capacity: 10, booked: 9, remaining: 1, requested: 2 });
    expect(find('INSERT INTO orders')).toBeUndefined();
    expect(state.day.booked_pieces).toBe(9);
  });

  it('the last slot: exactly filling the day is allowed, one more piece is 409', async () => {
    state.day = { capacity: 10, booked_pieces: 8 };
    await createOrder(input(), owner, KEY);
    expect(state.day.booked_pieces).toBe(10);

    const err = await caught(createOrder(input({ items: [input().items[1]!], advance: { amount: 0, method: 'cash' } }), owner, 'b-key-0002'));
    expect(err.code).toBe('DAY_FULL');
    expect(err.message).toMatch(/fully booked/);
  });

  it('409 DAY_CLOSED on a closed date, checked after taking the lock', async () => {
    state.closed = { reason: 'Eid' };
    const err = await caught(createOrder(input(), owner, KEY));
    expect(err.status).toBe(409);
    expect(err.code).toBe('DAY_CLOSED');
    expect(err.message).toContain('Eid');
  });

  it('400 for a due date in the past, 404 unknown customer, 422 disabled customer', async () => {
    state.pastDue = true;
    expect((await caught(createOrder(input(), owner, KEY))).status).toBe(400);
    state.pastDue = false;

    state.customer = null;
    expect((await caught(createOrder(input(), owner, KEY))).code).toBe('CUSTOMER_NOT_FOUND');

    state.customer = { id: 3, is_active: false };
    expect((await caught(createOrder(input(), owner, KEY))).code).toBe('CUSTOMER_INACTIVE');
    expect(find('FOR UPDATE')).toBeUndefined();
  });

  it("400 for another customer's profile or a profile of another garment, before touching capacity", async () => {
    state.profiles = [{ id: 10, customer_id: 99, garment_code: 'kurta', measurements: {} }];
    let err = await caught(createOrder(input(), owner, KEY));
    expect(err.status).toBe(400);
    expect(err.details).toEqual([{ path: 'items.0.profileId', message: "Not this customer's profile" }]);

    state.profiles = [{ id: 10, customer_id: 3, garment_code: 'pant', measurements: {} }];
    err = await caught(createOrder(input(), owner, KEY));
    expect(err.details).toEqual([{ path: 'items.0.profileId', message: 'Profile is for another garment' }]);
    expect(find('FOR UPDATE')).toBeUndefined();
  });
});

describe('createOrder: Idempotency-Key', () => {
  it('a retry with the same key returns the booked order and books nothing', async () => {
    state.existingOrderId = 55;
    const { order, replayed } = await createOrder(input(), owner, KEY);

    expect(replayed).toBe(true);
    expect(order.orderNo).toBe('SB-1042');
    expect(find('FOR UPDATE')).toBeUndefined();
    expect(find('INSERT INTO orders')).toBeUndefined();
  });

  it('a retry still gets its order when the due date has passed since', async () => {
    state.existingOrderId = 55;
    state.pastDue = true;
    expect((await createOrder(input(), owner, KEY)).replayed).toBe(true);
  });

  it('422 IDEMPOTENCY_KEY_REUSED when the key belongs to a different order', async () => {
    state.existingOrderId = 55;
    const err = await caught(createOrder(input({ dueDate: '2026-12-26' }), owner, KEY));
    expect(err.status).toBe(422);
    expect(err.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('two requests with one key at once: the loser hits the UNIQUE index and replays the winner', async () => {
    state.insertError = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'orders_idempotency_key_key',
      severity: 'ERROR',
    });
    // The lookup before the transaction finds nothing; the one after the error finds the winner.
    state.lookups = [null, 55];

    const { order, replayed } = await createOrder(input(), owner, KEY);
    expect(replayed).toBe(true);
    expect(order.id).toBe(55);
    expect(state.day.booked_pieces).toBe(0); // the loser's capacity update rolled back
  });

  it('other database errors are not swallowed', async () => {
    state.insertError = Object.assign(new Error('boom'), { code: '23514', constraint: 'orders_total_check', severity: 'ERROR' });
    await expect(createOrder(input(), owner, KEY)).rejects.toMatchObject({ code: '23514' });
  });
});

describe('releaseCapacity', () => {
  it('gives pieces back on the caller’s client, never below zero', async () => {
    state.day = { capacity: 10, booked_pieces: 3 };
    const client = { query: vi.fn((sql: string, params?: unknown[]) => answer(sql, params)) } as unknown as Queryable;

    expect(await releaseCapacity(client, '2026-12-24', 2)).toBe(1);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('GREATEST(0, booked_pieces - $2)'), ['2026-12-24', 2]);
    expect(await releaseCapacity(client, '2026-12-24', 5)).toBe(0);
  });

  it('0 pieces is a no-op; negative or fractional pieces throw', async () => {
    const query = vi.fn();
    const client = { query } as unknown as Queryable;
    expect(await releaseCapacity(client, '2026-12-24', 0)).toBe(0);
    expect(query).not.toHaveBeenCalled();
    await expect(releaseCapacity(client, '2026-12-24', -1)).rejects.toThrow(RangeError);
    await expect(releaseCapacity(client, '2026-12-24', 1.5)).rejects.toThrow(RangeError);
  });
});

describe('getCapacity', () => {
  it('remaining is capacity - booked, and 0 on closed or past days', async () => {
    const { today, days } = await getCapacity('2026-12-18', '2026-12-25');
    expect(today).toBe('2026-12-19');
    expect(days.map((d) => [d.date, d.remaining, d.closed, d.past])).toEqual([
      ['2026-12-24', 3, false, false],
      ['2026-12-25', 0, true, false],
      ['2026-12-18', 0, false, true],
    ]);
    expect(find('generate_series')!.params).toEqual(['2026-12-18', '2026-12-25']);
  });
});

describe('listOrders', () => {
  const none = { status: '', due: '', karigar: '', search: '' } as const;

  it('gives every order its pieces, loaded in one query', async () => {
    const orders = await listOrders(none, owner);
    expect(orders.map((o) => o.id)).toEqual([55, 56]);
    expect(orders[0]!.items).toEqual([
      { id: 1, garmentCode: 'kurta', garmentName: 'Kurta', status: 'booked', fabricNote: 'Own cloth', karigar: { id: 2, name: 'b-Karigar' } },
      { id: 2, garmentCode: 'pant', garmentName: 'Pant', status: 'booked', fabricNote: 'Own cloth', karigar: null },
    ]);
    expect(orders[1]!.items).toEqual([]);
    expect(state.calls).toHaveLength(2);
    expect(find('oi.order_id = ANY')!.params).toEqual([[55, 56]]);
  });

  it.each([
    ['sb1008', '%SB-1008%', '', '%%'],
    ['SB-1008', '%SB-1008%', '', '%%'],
    ['1008', '%1008%', '1008', '%1008%'],
    ['+92 300-999', '%+92 300-999%', '0300999', '%0300999%'],
    ['50%_', '%50\\%\\_%', '', '%%'],
  ])('search %s looks in order numbers and phones, as parameters', async (search, orderNo, digits, phone) => {
    await listOrders({ ...none, search }, owner);
    expect(find('LIMIT')!.params.slice(4)).toEqual([search, orderNo, digits, phone]);
  });

  it('a customer stays scoped to their own orders while searching', async () => {
    await listOrders({ ...none, search: '1008' }, { id: 3, name: 'b-Ali', role: 'customer' });
    expect(find('LIMIT')!.params[0]).toBe(3);
    expect(find('LIMIT')!.sql).toContain('o.customer_id = $1');
  });
});

describe('getOrder', () => {
  it('the owner and the customer whose order it is get all of it', async () => {
    for (const user of [owner, { id: 3, name: 'b-Ali', role: 'customer' } as const]) {
      expect(await getOrder(55, user)).toMatchObject({ id: 55, total: 4500, balance: 3500, items: [{ id: 1, price: 2500 }, { id: 2 }] });
    }
  });

  it('403 for another customer and for a karigar with no piece in it', async () => {
    expect((await caught(getOrder(55, { id: 4, name: 'x', role: 'customer' }))).status).toBe(403);
    expect((await caught(getOrder(55, { id: 9, name: 'x', role: 'karigar' }))).status).toBe(403);
  });

  it('an assigned karigar gets only their pieces, without money or the phone', async () => {
    const order = await getOrder(55, { id: 2, name: 'b-Karigar', role: 'karigar' });
    expect(order.items.map((i) => i.id)).toEqual([1]);
    expect(order.items[0]).toMatchObject({ measurements: { chest: 40 } });
    expect(JSON.stringify(order)).not.toMatch(/price|total|paid|balance|advance|phone/);
  });

  it('404 when the order does not exist', async () => {
    state.orderMissing = true;
    expect((await caught(getOrder(99, owner))).code).toBe('ORDER_NOT_FOUND');
  });
});
