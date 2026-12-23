// Workflow [C]: item status, order status and history routes
//
// Calls the exported Route Handlers directly, through the real workflow
// service and state machine. Only the database is faked: it keeps one order
// with its pieces in memory. Checks roles, ownership, 422 rules, the derived
// order status, rollback, and which events fire.

import { beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeItem {
  id: number;
  status: string;
  karigar_id: number | null;
  karigar_active: boolean | null;
}

const state = vi.hoisted(() => ({
  calls: [] as { sql: string; params: unknown[] }[],
  order: { id: 55, order_no: 'SB-1042', customer_id: 3, due_date: '2026-12-30', status: 'booked', total: 4500 },
  items: [] as FakeItem[],
  history: [] as unknown[][],
  paid: 0,
}));

function answer(sql: string, params: unknown[] = []) {
  state.calls.push({ sql, params });
  const rows = (r: unknown[]) => Promise.resolve({ rows: r, rowCount: r.length });
  const found = state.order.id === params[0];

  if (sql.includes('FROM orders WHERE id = $1')) return rows(found ? [{ ...state.order }] : []);
  if (sql.includes('FROM order_items oi')) return rows(state.items.map((i) => ({ ...i })));
  if (sql.includes('FROM payments')) return rows([{ paid: state.paid }]);
  if (sql.includes('INSERT INTO order_status_history')) {
    state.history.push(params);
    return rows([]);
  }
  if (sql.includes('UPDATE order_items') && sql.includes('WHERE id = $1')) {
    state.items.find((i) => i.id === params[0])!.status = params[1] as string;
    return rows([]);
  }
  if (sql.startsWith('UPDATE order_items')) {
    for (const i of state.items) i.status = /status = '(\w+)'/.exec(sql)![1]!;
    return rows([]);
  }
  if (sql.startsWith('UPDATE orders')) {
    state.order.status = (params[1] as string) ?? /status = '(\w+)'/.exec(sql)![1]!;
    return rows([]);
  }
  if (sql.includes('UPDATE day_capacity')) return rows([{ booked_pieces: 0 }]);
  if (sql.includes('FROM order_status_history h')) {
    return rows([
      {
        id: 1,
        order_item_id: 7,
        garment_name: 'Kurta',
        from_status: 'booked',
        to_status: 'cutting',
        changed_by_name: 'Test Karigar',
        note: 'c-note',
        created_at: new Date('2026-12-20T09:00:00Z'),
      },
    ]);
  }
  return rows([]);
}

vi.mock('@/server/db', () => ({
  SQL_TODAY: 'CURRENT_DATE',
  db: { query: (sql: string, params?: unknown[]) => answer(sql, params) },
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
    const before = structuredClone({ order: state.order, items: state.items, history: state.history });
    try {
      return await fn({ query: (sql: string, params?: unknown[]) => answer(sql, params) });
    } catch (err) {
      Object.assign(state, before); // ROLLBACK
      throw err;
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

import { PATCH as itemStatusRoute } from '@/app/api/orders/[id]/items/[itemId]/status/route';
import { PATCH as orderStatusRoute } from '@/app/api/orders/[id]/status/route';
import { GET as historyRoute } from '@/app/api/orders/[id]/history/route';
import { orderEvents } from '@/server/events/orderEvents';
import { logAudit } from '@/server/logger';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const otherKarigar: SessionUser = { id: 4, name: 'Test Karigar Two', role: 'karigar' };
const customer: SessionUser = { id: 3, name: 'c-Ali', role: 'customer' };
const otherCustomer: SessionUser = { id: 9, name: 'c-Other', role: 'customer' };

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

const moveItem = (status: string, { itemId = '7', id = '55' } = {}) =>
  itemStatusRoute(jsonRequest('PATCH', `/api/orders/${id}/items/${itemId}/status`, { status }), routeContext({ id, itemId }));
const moveOrder = (body: unknown, id = '55') =>
  orderStatusRoute(jsonRequest('PATCH', `/api/orders/${id}/status`, body), routeContext({ id }));
const history = (id = '55') => historyRoute(jsonRequest('GET', `/api/orders/${id}/history`), routeContext({ id }));
const errorCode = async (res: Response) => (await res.json()).error.code;

const onReady = vi.fn();
const onDelivered = vi.fn();
orderEvents.on('order.ready', onReady);
orderEvents.on('order.delivered', onDelivered);

function setItems(...statuses: string[]) {
  state.items = statuses.map((status, i) => ({ id: 7 + i, status, karigar_id: 2, karigar_active: true }));
}

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
  state.calls = [];
  state.history = [];
  state.paid = 0;
  state.order.status = 'booked';
  setItems('booked', 'booked');
});

describe('PATCH /api/orders/:id/items/:itemId/status', () => {
  it('401 logged out, 403 for a customer', async () => {
    expect((await moveItem('cutting')).status).toBe(401);
    await logInAs(customer);
    expect((await moveItem('cutting')).status).toBe(403);
  });

  it('the assigned karigar starts cutting: piece, order, history and audit log all follow', async () => {
    await logInAs(karigar);
    const res = await moveItem('cutting');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      item: { id: 7, status: 'cutting' },
      order: { id: 55, orderNo: 'SB-1042', status: 'cutting' },
    });
    expect(state.history).toEqual([[55, 7, 'booked', 'cutting', 2, null]]);
    expect(logAudit).toHaveBeenCalledWith(
      'order.statusChanged',
      expect.objectContaining({ orderId: 55, itemId: 7, from: 'booked', to: 'cutting', userId: 2 }),
    );
    // The order row is locked before anything is read or changed.
    expect(state.calls[0]!.sql).toContain('FOR UPDATE');
  });

  it("403 for another karigar's piece, and for a karigar whose account is switched off", async () => {
    await logInAs(otherKarigar);
    expect((await moveItem('cutting')).status).toBe(403);
    await logInAs(karigar);
    state.items[0]!.karigar_active = false;
    expect((await moveItem('cutting')).status).toBe(403);
    expect(state.history).toEqual([]);
  });

  it('422 for skipping work and for setting an order-level status on a piece', async () => {
    await logInAs(owner);
    const skipped = await moveItem('ready');
    expect(skipped.status).toBe(422);
    expect((await skipped.json()).error).toMatchObject({
      code: 'INVALID_TRANSITION',
      message: 'Cannot move item from Booked to Ready',
    });
    setItems('cutting');
    expect((await moveItem('cancelled')).status).toBe(422);
    setItems('delivered');
    expect((await moveItem('stitching')).status).toBe(422);
  });

  it('422 KARIGAR_REQUIRED when nobody is assigned', async () => {
    await logInAs(owner);
    state.items[0]!.karigar_id = null;
    const res = await moveItem('cutting');
    expect(res.status).toBe(422);
    expect(await errorCode(res)).toBe('KARIGAR_REQUIRED');
    expect(state.items[0]!.status).toBe('booked');
  });

  it('order.ready fires only when the last piece is ready', async () => {
    await logInAs(karigar);
    state.order.status = 'stitching';
    setItems('stitching', 'stitching');
    expect((await (await moveItem('ready')).json()).order.status).toBe('stitching');
    expect(onReady).not.toHaveBeenCalled();
    expect((await (await moveItem('ready', { itemId: '8' })).json()).order.status).toBe('ready');
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledWith(expect.objectContaining({ orderId: 55, orderNo: 'SB-1042' }));
  });

  it('only the owner sends a ready piece back', async () => {
    state.order.status = 'ready';
    setItems('ready');
    await logInAs(karigar);
    expect((await moveItem('alteration_requested')).status).toBe(403);
    await logInAs(owner);
    expect((await (await moveItem('alteration_requested')).json()).order.status).toBe('alteration_requested');
  });

  it('400 for an unknown status or bad id, 404 for a missing order or item', async () => {
    await logInAs(owner);
    expect((await moveItem('ironing')).status).toBe(400);
    expect((await moveItem('cutting', { itemId: 'abc' })).status).toBe(400);
    expect(await errorCode(await moveItem('cutting', { id: '999' }))).toBe('ORDER_NOT_FOUND');
    expect(await errorCode(await moveItem('cutting', { itemId: '999' }))).toBe('ITEM_NOT_FOUND');
  });
});

describe('PATCH /api/orders/:id/status', () => {
  it('delivers a ready, paid order', async () => {
    await logInAs(owner);
    state.order.status = 'ready';
    setItems('ready', 'ready');
    state.paid = 4500;
    const res = await moveOrder({ status: 'delivered' });
    expect(res.status).toBe(200);
    expect((await res.json()).order.status).toBe('delivered');
    expect(state.items.every((i) => i.status === 'delivered')).toBe(true);
    expect(onDelivered).toHaveBeenCalledTimes(1);
  });

  it('422 BALANCE_DUE until the owner overrides', async () => {
    await logInAs(owner);
    state.order.status = 'ready';
    setItems('ready');
    state.paid = 1000;
    const refused = await moveOrder({ status: 'delivered' });
    expect(refused.status).toBe(422);
    expect((await refused.json()).error).toMatchObject({
      code: 'BALANCE_DUE',
      details: { total: 4500, paid: 1000, balance: 3500 },
    });
    expect(onDelivered).not.toHaveBeenCalled();

    expect((await moveOrder({ status: 'delivered', override: true, note: 'c-pays Friday' })).status).toBe(200);
    expect(state.history).toEqual([[55, null, 'ready', 'delivered', 1, 'c-pays Friday']]);
  });

  it('cancels a booked order and gives its capacity back', async () => {
    await logInAs(customer);
    const res = await moveOrder({ status: 'cancelled' });
    expect(res.status).toBe(200);
    const release = state.calls.find((c) => c.sql.includes('UPDATE day_capacity'))!;
    expect(release.params).toEqual(['2026-12-30', 2]);
  });

  it('422 for cancelling once a piece is past Booked, and nothing changes', async () => {
    await logInAs(owner);
    state.order.status = 'cutting';
    setItems('cutting', 'booked');
    expect((await moveOrder({ status: 'cancelled' })).status).toBe(422);
    // Even if the order row were out of step with its pieces.
    state.order.status = 'booked';
    expect((await moveOrder({ status: 'cancelled' })).status).toBe(422);
    expect(state.items.map((i) => i.status)).toEqual(['cutting', 'booked']);
    expect(state.calls.some((c) => c.sql.includes('day_capacity'))).toBe(false);
  });

  it('422 for anything out of delivered or cancelled, and for delivering unfinished work', async () => {
    await logInAs(owner);
    for (const status of ['delivered', 'cancelled', 'stitching']) {
      state.order.status = status;
      expect((await moveOrder({ status: 'delivered', override: true })).status).toBe(422);
    }
  });

  it("403 for a karigar, another customer's order, or a customer delivering; 400 for other statuses", async () => {
    await logInAs(karigar);
    expect((await moveOrder({ status: 'cancelled' })).status).toBe(403);
    await logInAs(otherCustomer);
    expect((await moveOrder({ status: 'cancelled' })).status).toBe(403);
    await logInAs(customer);
    state.order.status = 'ready';
    expect((await moveOrder({ status: 'delivered', override: true })).status).toBe(403);
    await logInAs(owner);
    expect((await moveOrder({ status: 'cutting' })).status).toBe(400);
  });
});

describe('GET /api/orders/:id/history', () => {
  it('owner sees who did what; a customer sees their own order without names and notes', async () => {
    await logInAs(owner);
    const full = (await (await history()).json()).history[0];
    expect(full).toMatchObject({ itemId: 7, garmentName: 'Kurta', to: 'cutting', changedBy: 'Test Karigar', note: 'c-note' });
    await logInAs(customer);
    const limited = (await (await history()).json()).history[0];
    expect(limited).toMatchObject({ to: 'cutting', changedBy: null, note: null });
  });

  it("401 logged out, 403 karigar and another customer's order, 404 missing", async () => {
    expect((await history()).status).toBe(401);
    await logInAs(karigar);
    expect((await history()).status).toBe(403);
    await logInAs(otherCustomer);
    expect((await history()).status).toBe(403);
    await logInAs(owner);
    expect((await history('999')).status).toBe(404);
  });
});
