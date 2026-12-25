// Customers Route Handlers + validator [B]
//
// Calls the exported GET/POST/PUT functions directly with a Request, like
// auth-routes.test.ts. The customers service is replaced with mocks, so no
// database is needed: these tests check roles, ownership, validation and
// the shape of each response.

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
vi.mock('@/server/services/customers', () => ({
  searchCustomers: vi.fn(),
  createWalkInCustomer: vi.fn(),
  getCustomerDetail: vi.fn(),
  updateCustomer: vi.fn(),
}));
vi.mock('@/server/services/auth', () => ({ createCustomerLogin: vi.fn() }));

import { GET as listRoute, POST as createRoute } from '@/app/api/customers/route';
import { GET as getRoute, PUT as putRoute } from '@/app/api/customers/[id]/route';
import { POST as loginRoute } from '@/app/api/customers/[id]/login/route';
import { createCustomerLogin } from '@/server/services/auth';
import * as service from '@/server/services/customers';
import { AppError } from '@/server/http/AppError';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import { customerSchema } from '@/lib/validators/customer';
import type { Customer, CustomerDetail } from '@/lib/validators/customer';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const customerUser: SessionUser = { id: 3, name: 'Test Customer', role: 'customer' };

const ali: Customer = {
  id: 3,
  name: 'Ali Khan',
  phone: '03001234567',
  isWalkIn: true,
  isActive: true,
  createdAt: '2026-12-19T10:00:00.000Z',
};
const aliDetail: CustomerDetail = { ...ali, orderCount: 0, totalSpent: 0, balanceDue: 0, orders: [], profiles: [] };

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
});

describe('customerSchema', () => {
  it('trims the name and normalises the phone', () => {
    expect(customerSchema.parse({ name: '  Ali Khan ', phone: '+92 300 1234567' })).toEqual({
      name: 'Ali Khan',
      phone: '03001234567',
    });
  });

  it('rejects a one-letter name and a landline', () => {
    const result = customerSchema.safeParse({ name: 'A', phone: '0512345678' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['name', 'phone']);
  });
});

describe('GET /api/customers', () => {
  it('401 without a session', async () => {
    const res = await listRoute(jsonRequest('GET', '/api/customers'), routeContext());
    expect(res.status).toBe(401);
  });

  it('403 for a karigar or a customer', async () => {
    for (const user of [karigar, customerUser]) {
      await logInAs(user);
      expect((await listRoute(jsonRequest('GET', '/api/customers'), routeContext())).status).toBe(403);
    }
    expect(service.searchCustomers).not.toHaveBeenCalled();
  });

  it('passes the trimmed search to the service', async () => {
    await logInAs(owner);
    vi.mocked(service.searchCustomers).mockResolvedValue([{ ...ali, orderCount: 2, balanceDue: 500 }]);

    const res = await listRoute(jsonRequest('GET', '/api/customers?search=%20ali%20'), routeContext());

    expect(res.status).toBe(200);
    expect(service.searchCustomers).toHaveBeenCalledWith('ali');
    expect((await res.json()).customers).toHaveLength(1);
  });
});

describe('POST /api/customers', () => {
  it('201 with a Location header for a new walk-in', async () => {
    await logInAs(owner);
    vi.mocked(service.createWalkInCustomer).mockResolvedValue(ali);

    const res = await createRoute(
      jsonRequest('POST', '/api/customers', { name: 'Ali Khan', phone: '0300-1234567' }),
      routeContext(),
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('location')).toBe('/api/customers/3');
    expect(await res.json()).toEqual({ customer: ali });
    expect(service.createWalkInCustomer).toHaveBeenCalledWith({ name: 'Ali Khan', phone: '03001234567' });
  });

  it('400 with field details for a bad phone', async () => {
    await logInAs(owner);
    const res = await createRoute(jsonRequest('POST', '/api/customers', { name: 'Ali', phone: '123' }), routeContext());

    expect(res.status).toBe(400);
    const { error } = await res.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details[0].path).toBe('phone');
    expect(service.createWalkInCustomer).not.toHaveBeenCalled();
  });

  it('409 when the phone is already taken', async () => {
    await logInAs(owner);
    vi.mocked(service.createWalkInCustomer).mockRejectedValue(
      AppError.conflict('PHONE_TAKEN', 'Another account already uses this phone number.', { customerId: 9 }),
    );

    const res = await createRoute(
      jsonRequest('POST', '/api/customers', { name: 'Ali Khan', phone: '03001234567' }),
      routeContext(),
    );

    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatchObject({ code: 'PHONE_TAKEN', details: { customerId: 9 } });
  });
});

describe('GET /api/customers/:id', () => {
  it('lets the owner read any customer', async () => {
    await logInAs(owner);
    vi.mocked(service.getCustomerDetail).mockResolvedValue(aliDetail);

    const res = await getRoute(jsonRequest('GET', '/api/customers/3'), routeContext({ id: '3' }));

    expect(res.status).toBe(200);
    expect(service.getCustomerDetail).toHaveBeenCalledWith(3);
  });

  it('lets a customer read only their own record', async () => {
    await logInAs(customerUser);
    vi.mocked(service.getCustomerDetail).mockResolvedValue(aliDetail);

    expect((await getRoute(jsonRequest('GET', '/api/customers/3'), routeContext({ id: '3' }))).status).toBe(200);
    expect((await getRoute(jsonRequest('GET', '/api/customers/4'), routeContext({ id: '4' }))).status).toBe(403);
    expect(service.getCustomerDetail).toHaveBeenCalledTimes(1);
  });

  it('400 for an id that is not a number', async () => {
    await logInAs(owner);
    expect((await getRoute(jsonRequest('GET', '/api/customers/abc'), routeContext({ id: 'abc' }))).status).toBe(400);
  });

  it('404 when the customer does not exist', async () => {
    await logInAs(owner);
    vi.mocked(service.getCustomerDetail).mockRejectedValue(AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND'));

    const res = await getRoute(jsonRequest('GET', '/api/customers/99'), routeContext({ id: '99' }));
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/customers/:id', () => {
  it('updates name and phone (owner)', async () => {
    await logInAs(owner);
    vi.mocked(service.updateCustomer).mockResolvedValue({ ...ali, name: 'Ali Raza' });

    const res = await putRoute(
      jsonRequest('PUT', '/api/customers/3', { name: 'Ali Raza', phone: '03001234567' }),
      routeContext({ id: '3' }),
    );

    expect(res.status).toBe(200);
    expect((await res.json()).customer.name).toBe('Ali Raza');
    expect(service.updateCustomer).toHaveBeenCalledWith(3, { name: 'Ali Raza', phone: '03001234567' });
  });

  it('403 for a customer, even on their own record', async () => {
    await logInAs(customerUser);
    const res = await putRoute(
      jsonRequest('PUT', '/api/customers/3', { name: 'Ali Raza', phone: '03001234567' }),
      routeContext({ id: '3' }),
    );
    expect(res.status).toBe(403);
    expect(service.updateCustomer).not.toHaveBeenCalled();
  });
});

describe('POST /api/customers/:id/login', () => {
  const give = (password: string, id = '3') =>
    loginRoute(jsonRequest('POST', `/api/customers/${id}/login`, { password }), routeContext({ id }));

  it('401 without a session, 403 for a karigar or a customer', async () => {
    expect((await give('first-pass-1')).status).toBe(401);
    for (const user of [karigar, customerUser]) {
      await logInAs(user);
      expect((await give('first-pass-1')).status).toBe(403);
    }
    expect(createCustomerLogin).not.toHaveBeenCalled();
  });

  it('201 for the owner, and the answer has no password', async () => {
    await logInAs(owner);
    vi.mocked(createCustomerLogin).mockResolvedValue({ id: 3, name: ali.name, phone: ali.phone, role: 'customer' });
    const res = await give('first-pass-1');
    expect(res.status).toBe(201);
    expect(createCustomerLogin).toHaveBeenCalledWith(3, 'first-pass-1');
    expect(await res.text()).not.toContain('first-pass-1');
  });

  it('400 for a short password or a bad id', async () => {
    await logInAs(owner);
    expect((await give('short')).status).toBe(400);
    expect((await give('first-pass-1', 'abc')).status).toBe(400);
    expect(createCustomerLogin).not.toHaveBeenCalled();
  });

  it('409 when the customer can already log in', async () => {
    await logInAs(owner);
    vi.mocked(createCustomerLogin).mockRejectedValue(AppError.conflict('HAS_LOGIN', 'This customer can already log in'));
    const res = await give('first-pass-1');
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('HAS_LOGIN');
  });
});
