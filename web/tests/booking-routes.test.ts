// Booking Route Handlers [B]: POST/GET /api/orders, GET /api/orders/:id, GET /api/capacity
//
// Calls the exported handlers directly, like customers-routes.test.ts. The
// booking service is mocked, so these tests check roles, the Idempotency-Key
// header, validation, status codes and headers without a database.

import { beforeEach, describe, expect, it, vi } from 'vitest';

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
vi.mock('@/server/services/booking', () => ({
  createOrder: vi.fn(),
  listOrders: vi.fn(),
  getOrder: vi.fn(),
  getCapacity: vi.fn(),
}));

import { GET as listRoute, POST as createRoute } from '@/app/api/orders/route';
import { GET as getRoute } from '@/app/api/orders/[id]/route';
import { GET as capacityRoute } from '@/app/api/capacity/route';
import * as service from '@/server/services/booking';
import { AppError } from '@/server/http/AppError';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import type { BookedOrder } from '@/lib/validators/order';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const customerUser: SessionUser = { id: 3, name: 'Test Customer', role: 'customer' };

const KEY = '7b0c1f2e-b-test-key';
const body = {
  customerId: 3,
  dueDate: '2026-12-24',
  items: [{ garmentCode: 'kurta', profileId: 10, price: 2500, fabricNote: 'Own cloth' }],
  advance: { amount: 1000, method: 'jazzcash' },
};
const order: BookedOrder = {
  id: 55,
  orderNo: 'SB-1042',
  customer: { id: 3, name: 'b-Ali', phone: '03009990001' },
  bookedOn: '2026-12-19',
  dueDate: '2026-12-24',
  status: 'booked',
  pieces: 1,
  total: 2500,
  paid: 1000,
  balance: 1500,
  notes: null,
  createdAt: '2026-12-19T10:00:00.000Z',
  items: [],
  advance: { amount: 1000, method: 'jazzcash' },
};

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

const post = (b: unknown = body, key: string | null = KEY) =>
  createRoute(jsonRequest('POST', '/api/orders', b, key === null ? {} : { 'idempotency-key': key }), routeContext());

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
});

describe('POST /api/orders', () => {
  it('401 without a session; 403 for a karigar or a customer', async () => {
    expect((await post()).status).toBe(401);
    await logInAs(karigar);
    expect((await post()).status).toBe(403);
    await logInAs(customerUser);
    expect((await post()).status).toBe(403);
    expect(service.createOrder).not.toHaveBeenCalled();
  });

  it('400 IDEMPOTENCY_KEY_REQUIRED without the header or with a bad one', async () => {
    await logInAs(owner);
    for (const key of [null, 'short', 'has spaces in it', 'x'.repeat(101)]) {
      const res = await post(body, key);
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    }
    expect(service.createOrder).not.toHaveBeenCalled();
  });

  it('400 with field paths for a bad body', async () => {
    await logInAs(owner);
    const res = await post({ ...body, items: [], dueDate: '2026-02-30' });
    expect(res.status).toBe(400);
    const { error } = await res.json();
    const paths = error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['dueDate', 'items']));

    const tooMuch = await post({ ...body, advance: { amount: 3000, method: 'cash' } });
    expect((await tooMuch.json()).error.details[0]).toEqual({
      path: 'advance.amount',
      message: "Advance can't be more than the order total",
    });
  });

  it('201 + Location on a new booking, with the parsed body and key', async () => {
    await logInAs(owner);
    vi.mocked(service.createOrder).mockResolvedValue({ order, replayed: false });

    const res = await post();

    expect(res.status).toBe(201);
    expect(res.headers.get('location')).toBe('/api/orders/55');
    expect(res.headers.get('idempotent-replayed')).toBeNull();
    expect(await res.json()).toEqual({ order });
    expect(service.createOrder).toHaveBeenCalledWith(
      { ...body, notes: null, items: [{ ...body.items[0] }] },
      expect.objectContaining({ id: 1, role: 'owner' }),
      KEY,
    );
  });

  it('200 + Idempotent-Replayed when the key already booked the order', async () => {
    await logInAs(owner);
    vi.mocked(service.createOrder).mockResolvedValue({ order, replayed: true });

    const res = await post();

    expect(res.status).toBe(200);
    expect(res.headers.get('idempotent-replayed')).toBe('true');
    expect((await res.json()).order.orderNo).toBe('SB-1042');
  });

  it('passes the 409 DAY_FULL from the service through with its details', async () => {
    await logInAs(owner);
    const details = { date: '2026-12-24', capacity: 10, booked: 10, remaining: 0, requested: 1 };
    vi.mocked(service.createOrder).mockRejectedValue(AppError.conflict('DAY_FULL', '2026-12-24 is fully booked.', details));

    const res = await post();

    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatchObject({ code: 'DAY_FULL', details });
  });
});

describe('GET /api/orders', () => {
  it('403 for a karigar', async () => {
    await logInAs(karigar);
    expect((await listRoute(jsonRequest('GET', '/api/orders'), routeContext())).status).toBe(403);
  });

  it('owner filters by status, due date and karigar, and searches', async () => {
    await logInAs(owner);
    vi.mocked(service.listOrders).mockResolvedValue([order]);

    const res = await listRoute(jsonRequest('GET', '/api/orders?status=booked&due=2026-12-24&karigar=5&search=%20SB-1042%20'), routeContext());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ orders: [order] });
    expect(service.listOrders).toHaveBeenCalledWith(
      { status: 'booked', due: '2026-12-24', karigar: 5, search: 'SB-1042' },
      expect.objectContaining({ role: 'owner' }),
    );
  });

  it('a customer gets the list scoped by their own session; bad filters are 400', async () => {
    await logInAs(customerUser);
    vi.mocked(service.listOrders).mockResolvedValue([]);
    await listRoute(jsonRequest('GET', '/api/orders'), routeContext());
    expect(service.listOrders).toHaveBeenCalledWith({ status: '', due: '', karigar: '', search: '' }, expect.objectContaining({ id: 3, role: 'customer' }));

    for (const qs of ['status=lost', `search=${'1'.repeat(51)}`]) {
      expect((await listRoute(jsonRequest('GET', `/api/orders?${qs}`), routeContext())).status).toBe(400);
    }
  });
});

describe('GET /api/orders/:id', () => {
  const get = (id: string) => getRoute(jsonRequest('GET', `/api/orders/${id}`), routeContext({ id }));

  it('401 without a session; 400 for a bad id', async () => {
    expect((await get('55')).status).toBe(401);
    await logInAs(owner);
    for (const id of ['abc', '0', '-1', '1.5']) expect((await get(id)).status).toBe(400);
    expect(service.getOrder).not.toHaveBeenCalled();
  });

  it('200 { order } for every role, with the session passed on for the ownership check', async () => {
    vi.mocked(service.getOrder).mockResolvedValue(order);
    for (const user of [owner, customerUser, karigar]) {
      await logInAs(user);
      const res = await get('55');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ order });
      expect(service.getOrder).toHaveBeenLastCalledWith(55, expect.objectContaining({ id: user.id, role: user.role }));
    }
  });

  it('passes 403 and 404 from the service through', async () => {
    await logInAs(customerUser);
    vi.mocked(service.getOrder).mockRejectedValueOnce(AppError.forbidden());
    expect((await get('55')).status).toBe(403);
    vi.mocked(service.getOrder).mockRejectedValueOnce(AppError.notFound('Order not found', 'ORDER_NOT_FOUND'));
    const res = await get('99');
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('ORDER_NOT_FOUND');
  });
});

describe('GET /api/capacity', () => {
  it('401 without a session', async () => {
    expect((await capacityRoute(jsonRequest('GET', '/api/capacity?from=2026-12-01&to=2026-12-31'), routeContext())).status).toBe(401);
  });

  it('200 for owner and customer', async () => {
    const range = { today: '2026-12-19', days: [] };
    vi.mocked(service.getCapacity).mockResolvedValue(range);
    for (const user of [owner, customerUser]) {
      await logInAs(user);
      const res = await capacityRoute(jsonRequest('GET', '/api/capacity?from=2026-12-01&to=2026-12-31'), routeContext());
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(range);
    }
    expect(service.getCapacity).toHaveBeenCalledWith('2026-12-01', '2026-12-31');
  });

  it('400 for missing dates, to before from, or more than 62 days', async () => {
    await logInAs(owner);
    for (const qs of ['', '?from=2026-12-10&to=2026-12-01', '?from=2026-01-01&to=2026-12-31', '?from=2026-12-01&to=2026-13-01']) {
      expect((await capacityRoute(jsonRequest('GET', `/api/capacity${qs}`), routeContext())).status).toBe(400);
    }
    expect(service.getCapacity).not.toHaveBeenCalled();
  });
});
