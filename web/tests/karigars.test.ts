// Karigars [C]: accounts, assigning pieces, and "My pieces"
//
// Calls the exported Route Handlers directly, through the real karigars
// service. Only the database is faked: it answers each query by what it asks for.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  calls: [] as { sql: string; params: unknown[] }[],
  karigar: { id: 5, name: 'c-Javed', phone: '03971234567', is_active: true, open_pieces: 2 },
  phoneTaken: false,
  itemStatus: 'booked',
}));

function answer(sql: string, params: unknown[] = []) {
  state.calls.push({ sql, params });
  const rows = (r: unknown[]) => Promise.resolve({ rows: r, rowCount: r.length });
  if (sql.includes('INSERT INTO users')) return rows([{ id: 5 }]);
  if (sql.includes('WHERE phone = $1')) return rows(state.phoneTaken ? [{ id: 99 }] : []);
  if (sql.includes('AS open_pieces')) return rows(params.length === 0 || params[0] === 5 ? [state.karigar] : []);
  if (sql.includes('FROM orders WHERE id = $1 FOR UPDATE')) return rows(params[0] === 55 ? [{ id: 55 }] : []);
  if (sql.includes('SELECT status FROM order_items')) return rows(params[0] === 7 ? [{ status: state.itemStatus }] : []);
  if (sql.includes('SELECT id, name, is_active FROM users')) return rows(params[0] === 5 ? [state.karigar] : []);
  if (sql.includes('AS customer_name')) {
    return rows([
      {
        id: 7,
        order_id: 55,
        order_no: 'SB-1042',
        customer_name: 'c-Ali',
        due_date: '2026-12-30',
        garment_name: 'Kurta',
        status: 'cutting',
        design_notes: null,
        order_notes: null,
        measurements: { old_field: 3, chest: 40, length: 41.5 },
        field_definitions: [
          { key: 'length', label: 'Length', unit: 'in' },
          { key: 'chest', label: 'Chest', unit: 'in' },
          { key: 'cuff', label: 'Cuff', unit: 'in' },
        ],
        photos: [],
      },
    ]);
  }
  return rows([]);
}

vi.mock('@/server/db', () => ({
  db: { query: (sql: string, params?: unknown[]) => answer(sql, params) },
  withTransaction: (fn: (tx: unknown) => Promise<unknown>) =>
    fn({ query: (sql: string, params?: unknown[]) => answer(sql, params) }),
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

import bcrypt from 'bcryptjs';
import { GET as listRoute, POST as createRoute } from '@/app/api/karigars/route';
import { PATCH as updateRoute } from '@/app/api/karigars/[id]/route';
import { PATCH as profileRoute } from '@/app/api/karigars/me/route';
import { GET as myItemsRoute } from '@/app/api/karigars/me/items/route';
import { PATCH as assignRoute } from '@/app/api/orders/[id]/items/[itemId]/karigar/route';
import { dueInfo } from '@/lib/dueInfo';
import { logAudit } from '@/server/logger';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 5, name: 'c-Javed', role: 'karigar' };

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

const list = () => listRoute(jsonRequest('GET', '/api/karigars'), routeContext());
const create = (body: unknown) => createRoute(jsonRequest('POST', '/api/karigars', body), routeContext());
const update = (body: unknown, id = '5') => updateRoute(jsonRequest('PATCH', `/api/karigars/${id}`, body), routeContext({ id }));
const myItems = () => myItemsRoute(jsonRequest('GET', '/api/karigars/me/items'), routeContext());
const assign = (karigarId: unknown, { id = '55', itemId = '7' } = {}) =>
  assignRoute(
    jsonRequest('PATCH', `/api/orders/${id}/items/${itemId}/karigar`, { karigarId }),
    routeContext({ id, itemId }),
  );
const errorCode = async (res: Response) => (await res.json()).error.code;
const wrote = (sql: string) => state.calls.find((c) => c.sql.includes(sql));

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
  state.calls = [];
  state.phoneTaken = false;
  state.karigar.is_active = true;
  state.itemStatus = 'booked';
});

describe('karigar accounts', () => {
  it('owner only: 401 logged out, 403 for a karigar', async () => {
    expect((await list()).status).toBe(401);
    await logInAs(karigar);
    expect((await list()).status).toBe(403);
    expect((await create({ name: 'c-X Y', phone: '03971234567', password: 'secret123' })).status).toBe(403);
    expect((await update({ isActive: true })).status).toBe(403);
  });

  it('lists karigars with their open pieces', async () => {
    await logInAs(owner);
    expect(await (await list()).json()).toEqual({
      karigars: [{ id: 5, name: 'c-Javed', phone: '03971234567', isActive: true, openPieces: 2 }],
    });
  });

  it('creates an account with a hashed password and a normalised phone', async () => {
    await logInAs(owner);
    const res = await create({ name: 'c-Javed', phone: '+92 397 1234567', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.headers.get('Location')).toBe('/api/karigars/5');
    const [name, phone, hash] = wrote('INSERT INTO users')!.params as string[];
    expect([name, phone]).toEqual(['c-Javed', '03971234567']);
    expect(hash).not.toContain('secret123');
    expect(await bcrypt.compare('secret123', hash!)).toBe(true);
  });

  it('409 when the phone is taken, 400 for a short password', async () => {
    await logInAs(owner);
    expect((await create({ name: 'c-Javed', phone: '03971234567', password: 'short' })).status).toBe(400);
    state.phoneTaken = true;
    const res = await create({ name: 'c-Javed', phone: '03971234567', password: 'secret123' });
    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe('PHONE_TAKEN');
  });

  it('PATCH changes only what was sent and never logs the password', async () => {
    await logInAs(owner);
    expect((await update({ isActive: false })).status).toBe(200);
    expect(wrote('UPDATE users')!.params).toEqual([5, null, null, null, false]);
    expect((await update({ password: 'newsecret1' })).status).toBe(200);
    expect(JSON.stringify(vi.mocked(logAudit).mock.calls)).not.toContain('newsecret1');
    expect((await update({})).status).toBe(400);
    expect((await update({ isActive: false }, '999')).status).toBe(404);
  });
});

describe('PATCH /api/orders/:id/items/:itemId/karigar', () => {
  it('assigns and reassigns; only the owner may', async () => {
    await logInAs(karigar);
    expect((await assign(5)).status).toBe(403);
    await logInAs(owner);
    const res = await assign(5);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ item: { id: 7, karigar: { id: 5, name: 'c-Javed' } } });
    expect(wrote('UPDATE order_items')!.params).toEqual([7, 5]);
    state.itemStatus = 'stitching';
    expect((await assign(5)).status).toBe(200);
  });

  it('takes a piece back only while it is booked', async () => {
    await logInAs(owner);
    expect((await (await assign(null)).json()).item.karigar).toBeNull();
    state.itemStatus = 'cutting';
    expect(await errorCode(await assign(null))).toBe('KARIGAR_REQUIRED');
  });

  it('422 for a switched-off karigar or a closed piece', async () => {
    await logInAs(owner);
    state.karigar.is_active = false;
    expect(await errorCode(await assign(5))).toBe('KARIGAR_INACTIVE');
    state.karigar.is_active = true;
    state.itemStatus = 'delivered';
    const res = await assign(5);
    expect(res.status).toBe(422);
    expect(await errorCode(res)).toBe('ITEM_CLOSED');
    expect(wrote('UPDATE order_items')).toBeUndefined();
  });

  it('404 for a missing order, item or karigar; 400 for a bad body', async () => {
    await logInAs(owner);
    expect(await errorCode(await assign(5, { id: '999' }))).toBe('ORDER_NOT_FOUND');
    expect(await errorCode(await assign(5, { itemId: '999' }))).toBe('ITEM_NOT_FOUND');
    expect(await errorCode(await assign(6))).toBe('KARIGAR_NOT_FOUND');
    expect((await assign('5')).status).toBe(400);
  });
});

describe('GET /api/karigars/me/items', () => {
  it('asks for the pieces of whoever is logged in, with labelled measurements in form order', async () => {
    await logInAs(owner);
    expect((await myItems()).status).toBe(403);
    await logInAs(karigar);
    const { items } = await (await myItems()).json();
    expect(state.calls.at(-1)!.params).toEqual([5]);
    expect(items[0].measurements).toEqual([
      { label: 'Length', value: 41.5, unit: 'in' },
      { label: 'Chest', value: 40, unit: 'in' },
      { label: 'old field', value: 3, unit: 'in' },
    ]);
    expect(items[0]).not.toHaveProperty('price');
  });
});

describe('PATCH /api/karigars/me', () => {
  const save = (body: unknown) => profileRoute(jsonRequest('PATCH', '/api/karigars/me', body), routeContext());

  it('karigars only', async () => {
    expect((await save({ name: 'c-Javed', phone: '03971234567' })).status).toBe(401);
    await logInAs(owner);
    expect((await save({ name: 'c-Javed', phone: '03971234567' })).status).toBe(403);
    expect(wrote('UPDATE users')).toBeUndefined();
  });

  it('changes only the name and phone of whoever is logged in', async () => {
    await logInAs(karigar);
    const res = await save({ id: 1, name: 'c-Javed A', phone: '0397 1234567', password: 'sneaky123', isActive: true });
    expect(res.status).toBe(200);
    expect(wrote('UPDATE users')!.params).toEqual([5, 'c-Javed A', '03971234567', null, null]);
  });

  it('409 for a phone in use, 400 for a bad one, 401 when switched off', async () => {
    await logInAs(karigar);
    expect((await save({ name: 'c-Javed', phone: '123' })).status).toBe(400);
    state.phoneTaken = true;
    expect(await errorCode(await save({ name: 'c-Javed', phone: '03971234567' }))).toBe('PHONE_TAKEN');
    state.phoneTaken = false;
    state.karigar.is_active = false;
    expect((await save({ name: 'c-Javed', phone: '03971234567' })).status).toBe(401);
    expect(wrote('UPDATE users')).toBeUndefined();
  });
});

describe('dueInfo', () => {
  it('says how late or how close a piece is', () => {
    expect(dueInfo('2026-12-16', '2026-12-25')).toEqual({ tone: 'late', title: '9 days late', detail: 'Was due 16 Dec' });
    expect(dueInfo('2026-12-24', '2026-12-25').title).toBe('1 day late');
    expect(dueInfo('2026-12-25', '2026-12-25')).toEqual({ tone: 'today', title: 'Due today', detail: '25 Dec' });
    expect(dueInfo('2027-01-01', '2026-12-25')).toEqual({ tone: 'later', title: 'Due 1 Jan 2027', detail: '7 days left' });
  });
});
