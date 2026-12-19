// Payments [B]: POST / GET /api/orders/:id/payments, payments service, Zod schema
//
// Calls the exported Route Handlers directly, through the real payments
// service. Only the database is faked: it answers each query by what it asks
// for and keeps the order's payments in memory, so these tests check roles,
// ownership, validation, the balance rules (422 OVERPAYMENT / NOTHING_DUE /
// ORDER_CANCELLED), the order row lock, rollback, and that user input only
// travels as $1, $2 parameters.

import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FakePayment {
  id: number;
  order_id: number;
  amount: number;
  method: string;
  kind: string;
  note: string | null;
  received_by: number | null;
  created_at: Date;
}

const state = vi.hoisted(() => ({
  calls: [] as { sql: string; params: unknown[] }[],
  order: null as null | { id: number; order_no: string; customer_id: number; status: string; total: number },
  payments: [] as FakePayment[],
  nextId: 100,
  inTransaction: false,
  committed: false,
}));

function answer(sql: string, params: unknown[] = []) {
  state.calls.push({ sql, params });
  const rows = (r: unknown[]) => Promise.resolve({ rows: r, rowCount: r.length });
  const paidFor = (orderId: number) =>
    state.payments.filter((p) => p.order_id === orderId).reduce((s, p) => s + p.amount, 0);
  const withName = (p: FakePayment) => ({ ...p, received_by_name: p.received_by === 1 ? 'Test Owner' : null });

  if (sql.startsWith('SELECT id FROM orders WHERE id = $1 FOR UPDATE')) {
    return rows(state.order && state.order.id === params[0] ? [{ id: state.order.id }] : []);
  }
  if (sql.includes('FROM orders o') && sql.includes('WHERE o.id = $1')) {
    const o = state.order && state.order.id === params[0] ? state.order : null;
    return rows(o ? [{ ...o, paid: paidFor(o.id) }] : []);
  }
  if (sql.includes('INSERT INTO payments')) {
    const [order_id, amount, method, kind, note, received_by] = params as [number, number, string, string, string | null, number];
    const p: FakePayment = {
      id: state.nextId++,
      order_id,
      amount,
      method,
      kind,
      note,
      received_by,
      created_at: new Date('2026-12-19T12:00:00Z'),
    };
    state.payments.push(p);
    return rows([{ id: p.id }]);
  }
  if (sql.includes('FROM payments p') && sql.includes('WHERE p.id = $1')) {
    return rows(state.payments.filter((p) => p.id === params[0]).map(withName));
  }
  if (sql.includes('FROM payments p') && sql.includes('WHERE p.order_id = $1')) {
    return rows(state.payments.filter((p) => p.order_id === params[0]).map(withName));
  }
  return rows([]);
}

vi.mock('@/server/db', () => ({
  db: { query: (sql: string, params?: unknown[]) => answer(sql, params) },
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
    state.inTransaction = true;
    const before = [...state.payments];
    try {
      const result = await fn({ query: (sql: string, params?: unknown[]) => answer(sql, params) });
      state.committed = true;
      return result;
    } catch (err) {
      state.payments = before; // ROLLBACK
      throw err;
    } finally {
      state.inTransaction = false;
    }
  },
}));

const cookieStore = vi.hoisted(() => {
  const jar = new Map<string, string>();
  return {
    jar,
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  };
});

vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));
vi.mock('@/server/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logAccess: vi.fn(),
  logAudit: vi.fn(),
}));

import { GET as listRoute, POST as recordRoute } from '@/app/api/orders/[id]/payments/route';
import { balanceDue } from '@/server/services/payments';
import { recordPaymentSchema } from '@/lib/validators/order';
import { logAudit } from '@/server/logger';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const customer: SessionUser = { id: 3, name: 'b-Ali', role: 'customer' };
const otherCustomer: SessionUser = { id: 9, name: 'b-Other', role: 'customer' };

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

const post = (body: unknown, id = '55') =>
  recordRoute(jsonRequest('POST', `/api/orders/${id}/payments`, body), routeContext({ id }));
const get = (id = '55') => listRoute(jsonRequest('GET', `/api/orders/${id}/payments`), routeContext({ id }));

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
  state.calls = [];
  state.order = { id: 55, order_no: 'SB-1042', customer_id: 3, status: 'ready', total: 4500 };
  state.payments = [
    {
      id: 1,
      order_id: 55,
      amount: 1000,
      method: 'cash',
      kind: 'advance',
      note: null,
      received_by: 1,
      created_at: new Date('2026-12-15T09:00:00Z'),
    },
  ];
  state.nextId = 100;
  state.committed = false;
});

describe('recordPaymentSchema', () => {
  it('defaults method to cash, kind to balance and a blank note to null', () => {
    expect(recordPaymentSchema.parse({ amount: 500, note: '  ' })).toEqual({
      amount: 500,
      method: 'cash',
      kind: 'balance',
      note: null,
    });
  });

  it.each([
    [{ amount: 0 }, 'Amount must be at least Rs 1'],
    [{ amount: -5 }, "Amount can't be negative"],
    [{ amount: 10.5 }, 'Amount must be whole rupees'],
    [{ amount: '500' }, 'Amount must be a number'],
    [{ amount: 500, method: 'cheque' }, 'Pick how the customer paid'],
    [{ amount: 500, kind: 'refund' }, 'Pick advance, balance or other'],
    [{ amount: 500, note: 'x'.repeat(201) }, 'Note is too long (200 characters max)'],
  ])('refuses %j', (input, message) => {
    const result = recordPaymentSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe('balanceDue', () => {
  it('is total minus paid, never negative, and 0 for a cancelled order', () => {
    expect(balanceDue({ status: 'ready', total: 4500, paid: 1000 })).toBe(3500);
    expect(balanceDue({ status: 'ready', total: 4500, paid: 5000 })).toBe(0);
    expect(balanceDue({ status: 'cancelled', total: 4500, paid: 1000 })).toBe(0);
  });
});

describe('POST /api/orders/:id/payments', () => {
  it('401 without a session, 403 for a karigar or customer', async () => {
    expect((await post({ amount: 500 })).status).toBe(401);
    await logInAs(karigar);
    expect((await post({ amount: 500 })).status).toBe(403);
    await logInAs(customer);
    expect((await post({ amount: 500 })).status).toBe(403);
    expect(state.payments).toHaveLength(1);
  });

  it('records a partial payment in a transaction that locks the order row', async () => {
    await logInAs(owner);
    const res = await post({ amount: 1500, method: 'jazzcash', kind: 'other', note: 'b-part payment' });
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.payment).toMatchObject({
      id: 100,
      orderId: 55,
      amount: 1500,
      method: 'jazzcash',
      kind: 'other',
      note: 'b-part payment',
      receivedBy: 'Test Owner',
    });
    expect(json.summary).toEqual({ orderId: 55, orderNo: 'SB-1042', status: 'ready', total: 4500, paid: 2500, balance: 2000 });
    expect(state.committed).toBe(true);

    // The lock is its own statement, BEFORE the payments sum is read: a sum in
    // the locking statement would use the snapshot from before the wait.
    const lockAt = state.calls.findIndex((c) => c.sql.includes('FOR UPDATE'));
    const sumAt = state.calls.findIndex((c) => c.sql.includes('FROM orders o'));
    const insertAt = state.calls.findIndex((c) => c.sql.includes('INSERT INTO payments'));
    expect(state.calls[lockAt]!.params).toEqual([55]);
    expect(state.calls[lockAt]!.sql).not.toContain('sum(');
    expect(lockAt).toBeLessThan(sumAt);
    expect(sumAt).toBeLessThan(insertAt);
    expect(logAudit).toHaveBeenCalledWith('payment.recorded', expect.objectContaining({ orderId: 55, amount: 1500, balance: 2000 }));
  });

  it('settles the full balance and then refuses any more with 422 NOTHING_DUE', async () => {
    await logInAs(owner);
    const res = await post({ amount: 3500 });
    expect(res.status).toBe(201);
    expect((await res.json()).summary).toMatchObject({ paid: 4500, balance: 0 });

    const again = await post({ amount: 1 });
    expect(again.status).toBe(422);
    expect((await again.json()).error.code).toBe('NOTHING_DUE');
    expect(state.payments).toHaveLength(2);
  });

  it('422 OVERPAYMENT when the amount is more than the balance, and nothing is saved', async () => {
    await logInAs(owner);
    const res = await post({ amount: 3501 });
    expect(res.status).toBe(422);
    const { error } = await res.json();
    expect(error.code).toBe('OVERPAYMENT');
    expect(error.details).toEqual({ total: 4500, paid: 1000, balance: 3500, requested: 3501 });
    expect(state.payments).toHaveLength(1);
    expect(state.calls.some((c) => c.sql.includes('INSERT INTO payments'))).toBe(false);
  });

  it('422 ORDER_CANCELLED for a cancelled order', async () => {
    await logInAs(owner);
    state.order!.status = 'cancelled';
    const res = await post({ amount: 500 });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('ORDER_CANCELLED');
  });

  it('400 for a bad body or id, 404 for a missing order', async () => {
    await logInAs(owner);
    const bad = await post({ amount: 0 });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.details[0]).toEqual({ path: 'amount', message: 'Amount must be at least Rs 1' });
    expect((await post({ amount: 500 }, 'abc')).status).toBe(400);
    const missing = await post({ amount: 500 }, '999');
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe('ORDER_NOT_FOUND');
  });

  it('sends user input only as $1, $2 parameters', async () => {
    await logInAs(owner);
    const note = "b-'); DROP TABLE payments; --";
    expect((await post({ amount: 100, note })).status).toBe(201);
    const insert = state.calls.find((c) => c.sql.includes('INSERT INTO payments'))!;
    expect(insert.sql).not.toContain('DROP TABLE');
    expect(insert.params).toEqual([55, 100, 'cash', 'balance', note, 1]);
  });
});

describe('GET /api/orders/:id/payments', () => {
  it('owner sees the payments and the balance due', async () => {
    await logInAs(owner);
    const res = await get();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.payments).toEqual([
      {
        id: 1,
        orderId: 55,
        amount: 1000,
        method: 'cash',
        kind: 'advance',
        note: null,
        receivedBy: 'Test Owner',
        createdAt: '2026-12-15T09:00:00.000Z',
      },
    ]);
    expect(json.summary).toEqual({ orderId: 55, orderNo: 'SB-1042', status: 'ready', total: 4500, paid: 1000, balance: 3500 });
  });

  it('a customer sees their own order, 403 for someone else\'s, karigar 403, 401 logged out', async () => {
    expect((await get()).status).toBe(401);
    await logInAs(customer);
    expect((await get()).status).toBe(200);
    await logInAs(otherCustomer);
    expect((await get()).status).toBe(403);
    await logInAs(karigar);
    expect((await get()).status).toBe(403);
  });

  it('404 for a missing order', async () => {
    await logInAs(owner);
    expect((await get('999')).status).toBe(404);
  });
});
