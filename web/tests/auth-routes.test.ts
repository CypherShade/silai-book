// Auth Route Handlers + withHandler() [A]
//
// Calls the exported GET/POST/PATCH functions directly with a Request, as the
// README's Testing section describes. The database services and the cookie
// store are replaced with in-memory fakes, so no database is needed.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const cookieStore = vi.hoisted(() => {
  const jar = new Map<string, { value: string; options?: Record<string, unknown> }>();
  return {
    jar,
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => void jar.set(name, { value, options }),
  };
});

vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));
vi.mock('@/server/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logAccess: vi.fn(),
  logAudit: vi.fn(),
}));
vi.mock('@/server/services/auth', () => ({
  registerCustomer: vi.fn(),
  verifyLogin: vi.fn(),
  findActiveUser: vi.fn(),
  changePassword: vi.fn(),
}));
vi.mock('@/server/services/shop', () => ({ getShop: vi.fn(), updateShop: vi.fn() }));

import { POST as login } from '@/app/api/auth/login/route';
import { POST as register } from '@/app/api/auth/register/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as me } from '@/app/api/auth/me/route';
import { PATCH as changePasswordRoute } from '@/app/api/auth/password/route';
import { PUT as putShop } from '@/app/api/shop/route';
import * as authService from '@/server/services/auth';
import * as shopService from '@/server/services/shop';
import { AppError } from '@/server/http/AppError';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession, verifySession } from '@/server/auth/jwt';
import type { PublicUser, SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: PublicUser = { id: 1, name: 'Test Owner', phone: '03000000001', role: 'owner' };
const customer: PublicUser = { id: 3, name: 'Test Customer', phone: '03000000003', role: 'customer' };

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

const ctx = routeContext();

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
});

describe('POST /api/auth/login', () => {
  it('logs in, normalises the phone and sets an httpOnly session cookie', async () => {
    vi.mocked(authService.verifyLogin).mockResolvedValue(owner);

    const res = await login(jsonRequest('POST', '/api/auth/login', { phone: '+92 300 0000001', password: 'owner123' }), ctx);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: owner });
    expect(authService.verifyLogin).toHaveBeenCalledWith('03000000001', 'owner123');

    const cookie = cookieStore.jar.get(SESSION_COOKIE)!;
    expect(cookie.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 3600 });
    expect(await verifySession(cookie.value)).toEqual({ id: 1, name: 'Test Owner', role: 'owner' });
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('400 with field details for an invalid phone, without touching the database', async () => {
    const res = await login(jsonRequest('POST', '/api/auth/login', { phone: '12345', password: 'x' }), ctx);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details[0].path).toBe('phone');
    expect(authService.verifyLogin).not.toHaveBeenCalled();
  });

  it('400 INVALID_JSON for a body that is not JSON', async () => {
    const res = await login(jsonRequest('POST', '/api/auth/login', 'not json'), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_JSON');
  });

  it('401 for wrong credentials, and no cookie', async () => {
    vi.mocked(authService.verifyLogin).mockRejectedValue(AppError.unauthorized('Wrong phone number or password', 'INVALID_CREDENTIALS'));

    const res = await login(jsonRequest('POST', '/api/auth/login', { phone: '03000000001', password: 'nope' }), ctx);

    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('INVALID_CREDENTIALS');
    expect(cookieStore.jar.has(SESSION_COOKIE)).toBe(false);
  });

  it('429 on the 6th attempt for one phone, even from a new IP each time', async () => {
    vi.mocked(authService.verifyLogin).mockRejectedValue(AppError.unauthorized('Wrong', 'INVALID_CREDENTIALS'));
    const attempt = (i: number) =>
      login(jsonRequest('POST', '/api/auth/login', { phone: '03000000001', password: 'nope' }, { 'x-forwarded-for': `10.0.0.${i}` }), ctx);

    for (let i = 1; i <= 5; i++) expect((await attempt(i)).status).toBe(401);
    const blocked = await attempt(6);

    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});

describe('POST /api/auth/register', () => {
  it('201 with Location, and logs the new customer in', async () => {
    vi.mocked(authService.registerCustomer).mockResolvedValue(customer);

    const res = await register(
      jsonRequest('POST', '/api/auth/register', { name: ' Test Customer ', phone: '0300-0000003', password: 'customer123' }),
      ctx,
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('location')).toBe('/api/auth/me');
    expect(authService.registerCustomer).toHaveBeenCalledWith({ name: 'Test Customer', phone: '03000000003', password: 'customer123' });
    expect(cookieStore.jar.has(SESSION_COOKIE)).toBe(true);
  });

  it('400 for a short password', async () => {
    const res = await register(jsonRequest('POST', '/api/auth/register', { name: 'Ali', phone: '03001234567', password: 'short' }), ctx);
    expect(res.status).toBe(400);
    expect(authService.registerCustomer).not.toHaveBeenCalled();
  });

  it('409 when the service reports the phone is taken', async () => {
    vi.mocked(authService.registerCustomer).mockRejectedValue(AppError.conflict('PHONE_TAKEN', 'Already registered'));
    const res = await register(jsonRequest('POST', '/api/auth/register', { name: 'Ali', phone: '03001234567', password: 'longenough' }), ctx);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('PHONE_TAKEN');
  });

  it('maps a Postgres unique violation to 409 DUPLICATE', async () => {
    vi.mocked(authService.registerCustomer).mockRejectedValue(
      Object.assign(new Error('duplicate key'), { code: '23505', severity: 'ERROR', constraint: 'users_phone_key' }),
    );
    const res = await register(jsonRequest('POST', '/api/auth/register', { name: 'Ali', phone: '03001234567', password: 'longenough' }), ctx);
    const body = await res.json();
    expect(res.status).toBe(409);
    expect(body.error).toMatchObject({ code: 'DUPLICATE', details: { constraint: 'users_phone_key' } });
  });

  it('500 hides the details of an unexpected error', async () => {
    vi.mocked(authService.registerCustomer).mockRejectedValue(new Error('connection string leaked here'));
    const res = await register(jsonRequest('POST', '/api/auth/register', { name: 'Ali', phone: '03001234567', password: 'longenough' }), ctx);
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('leaked');
    expect(body.error.requestId).toBeTruthy();
  });
});

describe('GET /api/auth/me', () => {
  it('401 without a session', async () => {
    const res = await me(jsonRequest('GET', '/api/auth/me'), ctx);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('UNAUTHORIZED');
  });

  it('401 with a forged cookie', async () => {
    cookieStore.set(SESSION_COOKIE, 'not.a.jwt');
    expect((await me(jsonRequest('GET', '/api/auth/me'), ctx)).status).toBe(401);
  });

  it('returns the fresh user from the database', async () => {
    await logInAs(owner);
    vi.mocked(authService.findActiveUser).mockResolvedValue(owner);
    const res = await me(jsonRequest('GET', '/api/auth/me'), ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ user: owner });
  });

  it('401 and clears the cookie when the account was deactivated', async () => {
    await logInAs(owner);
    vi.mocked(authService.findActiveUser).mockResolvedValue(null);
    const res = await me(jsonRequest('GET', '/api/auth/me'), ctx);
    expect(res.status).toBe(401);
    expect(cookieStore.jar.get(SESSION_COOKIE)).toMatchObject({ value: '', options: { maxAge: 0 } });
  });
});

describe('PATCH /api/auth/password', () => {
  const body = { currentPassword: 'old-password', newPassword: 'new-password' };

  it('401 without a session', async () => {
    expect((await changePasswordRoute(jsonRequest('PATCH', '/api/auth/password', body), ctx)).status).toBe(401);
  });

  it('204 and calls the service for the logged-in user', async () => {
    await logInAs(customer);
    const res = await changePasswordRoute(jsonRequest('PATCH', '/api/auth/password', body), ctx);
    expect(res.status).toBe(204);
    expect(authService.changePassword).toHaveBeenCalledWith(3, 'old-password', 'new-password');
  });

  it('400 when the new password equals the old one', async () => {
    await logInAs(customer);
    const res = await changePasswordRoute(jsonRequest('PATCH', '/api/auth/password', { currentPassword: 'same-pass', newPassword: 'same-pass' }), ctx);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/logout', () => {
  it('204 and clears the cookie, even without a valid session', async () => {
    cookieStore.set(SESSION_COOKIE, 'expired-or-garbage');
    const res = await logout(jsonRequest('POST', '/api/auth/logout'), ctx);
    expect(res.status).toBe(204);
    expect(cookieStore.jar.get(SESSION_COOKIE)?.options).toMatchObject({ maxAge: 0 });
  });
});

describe('withHandler roles (PUT /api/shop)', () => {
  const shop = { name: 'Rafiq Tailors', phone: null, address: null, dailyCapacity: 12 };

  it('403 for a customer', async () => {
    await logInAs(customer);
    const res = await putShop(jsonRequest('PUT', '/api/shop', shop), ctx);
    expect(res.status).toBe(403);
    expect(shopService.updateShop).not.toHaveBeenCalled();
  });

  it('owner passes the role check and gets validated input', async () => {
    await logInAs(owner);
    vi.mocked(shopService.updateShop).mockResolvedValue({ ...shop, updatedAt: '2026-12-04T00:00:00.000Z' });
    const res = await putShop(jsonRequest('PUT', '/api/shop', { ...shop, phone: '' }), ctx);
    expect(res.status).toBe(200);
    expect(shopService.updateShop).toHaveBeenCalledWith(shop); // '' became null
  });
});
