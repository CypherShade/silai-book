// Measurement profile Route Handlers [B]
//
// Calls the exported GET/POST/PUT functions directly, like customers-routes.test.ts.
// The profiles service is mocked, so these tests check roles, ownership,
// validation and response shapes without a database.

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
vi.mock('@/server/services/profiles', () => ({
  listProfiles: vi.fn(),
  createProfile: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}));

import { GET as listRoute, POST as createRoute } from '@/app/api/customers/[id]/profiles/route';
import { PUT as putRoute } from '@/app/api/profiles/[id]/route';
import * as service from '@/server/services/profiles';
import { AppError } from '@/server/http/AppError';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import { GARMENT_CATALOGUE, type MeasurementProfile } from '@/lib/validators/garments';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const customerUser: SessionUser = { id: 3, name: 'Test Customer', role: 'customer' };

const measurements = { length: 40, chest: 40, waist: 36, shoulder: 18, sleeve: 24, collar: 15.5, cuff: 9 };
const profile: MeasurementProfile = {
  id: 10,
  customerId: 3,
  garmentCode: 'kurta',
  garmentName: 'Kurta',
  fieldDefinitions: [...GARMENT_CATALOGUE.kurta.fields],
  label: 'Self',
  measurements,
  notes: null,
  takenAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
  isLatest: true,
};

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
});

describe('GET /api/customers/:id/profiles', () => {
  it('401 without a session, 403 for a karigar', async () => {
    expect((await listRoute(jsonRequest('GET', '/api/customers/3/profiles'), routeContext({ id: '3' }))).status).toBe(401);
    await logInAs(karigar);
    expect((await listRoute(jsonRequest('GET', '/api/customers/3/profiles'), routeContext({ id: '3' }))).status).toBe(403);
    expect(service.listProfiles).not.toHaveBeenCalled();
  });

  it('owner reads any customer, with an optional garment filter', async () => {
    await logInAs(owner);
    vi.mocked(service.listProfiles).mockResolvedValue([profile]);

    const res = await listRoute(jsonRequest('GET', '/api/customers/3/profiles?garment=kurta'), routeContext({ id: '3' }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ profiles: [profile] });
    expect(service.listProfiles).toHaveBeenCalledWith(3, 'kurta');
  });

  it('a customer reads only their own profiles', async () => {
    await logInAs(customerUser);
    vi.mocked(service.listProfiles).mockResolvedValue([]);

    expect((await listRoute(jsonRequest('GET', '/api/customers/3/profiles'), routeContext({ id: '3' }))).status).toBe(200);
    expect((await listRoute(jsonRequest('GET', '/api/customers/4/profiles'), routeContext({ id: '4' }))).status).toBe(403);
    expect(service.listProfiles).toHaveBeenCalledTimes(1);
    expect(service.listProfiles).toHaveBeenCalledWith(3, '');
  });

  it('400 for a bad id or garment filter', async () => {
    await logInAs(owner);
    expect((await listRoute(jsonRequest('GET', '/api/customers/x/profiles'), routeContext({ id: 'x' }))).status).toBe(400);
    const res = await listRoute(jsonRequest('GET', '/api/customers/3/profiles?garment=DROP%20TABLE'), routeContext({ id: '3' }));
    expect(res.status).toBe(400);
    expect(service.listProfiles).not.toHaveBeenCalled();
  });

  it('404 when the customer does not exist', async () => {
    await logInAs(owner);
    vi.mocked(service.listProfiles).mockRejectedValue(AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND'));
    const res = await listRoute(jsonRequest('GET', '/api/customers/999/profiles'), routeContext({ id: '999' }));
    expect(res.status).toBe(404);
  });
});

describe('POST /api/customers/:id/profiles', () => {
  const body = { garmentCode: 'kurta', label: ' Son ', measurements };

  it('201 with Location, passing the trimmed body to the service', async () => {
    await logInAs(owner);
    vi.mocked(service.createProfile).mockResolvedValue({ ...profile, label: 'Son' });

    const res = await createRoute(jsonRequest('POST', '/api/customers/3/profiles', body), routeContext({ id: '3' }));

    expect(res.status).toBe(201);
    expect(res.headers.get('location')).toBe('/api/profiles/10');
    expect((await res.json()).profile.label).toBe('Son');
    expect(service.createProfile).toHaveBeenCalledWith(3, { garmentCode: 'kurta', label: 'Son', notes: null, measurements });
  });

  it('a customer can add to their own record only', async () => {
    await logInAs(customerUser);
    vi.mocked(service.createProfile).mockResolvedValue(profile);
    expect((await createRoute(jsonRequest('POST', '/api/customers/3/profiles', body), routeContext({ id: '3' }))).status).toBe(201);
    expect((await createRoute(jsonRequest('POST', '/api/customers/4/profiles', body), routeContext({ id: '4' }))).status).toBe(403);
    expect(service.createProfile).toHaveBeenCalledTimes(1);
  });

  it('400 when garmentCode is missing or measurements is not an object', async () => {
    await logInAs(owner);
    const noGarment = await createRoute(jsonRequest('POST', '/api/customers/3/profiles', { measurements }), routeContext({ id: '3' }));
    expect(noGarment.status).toBe(400);
    expect((await noGarment.json()).error.details[0].path).toBe('garmentCode');

    const badShape = await createRoute(
      jsonRequest('POST', '/api/customers/3/profiles', { garmentCode: 'kurta', measurements: [40] }),
      routeContext({ id: '3' }),
    );
    expect(badShape.status).toBe(400);
    expect(service.createProfile).not.toHaveBeenCalled();
  });

  it('passes on the service field errors (e.g. measurements.chest)', async () => {
    await logInAs(owner);
    vi.mocked(service.createProfile).mockRejectedValue(
      AppError.badRequest('Enter chest', [{ path: 'measurements.chest', message: 'Enter chest' }]),
    );
    const res = await createRoute(jsonRequest('POST', '/api/customers/3/profiles', body), routeContext({ id: '3' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.details).toEqual([{ path: 'measurements.chest', message: 'Enter chest' }]);
  });

  it('422 when the garment is switched off', async () => {
    await logInAs(owner);
    vi.mocked(service.createProfile).mockRejectedValue(AppError.unprocessable('GARMENT_INACTIVE', 'Kurta is switched off'));
    const res = await createRoute(jsonRequest('POST', '/api/customers/3/profiles', body), routeContext({ id: '3' }));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('GARMENT_INACTIVE');
  });
});

describe('PUT /api/profiles/:id', () => {
  const body = { label: 'Self', notes: 'Loose fit', measurements: { ...measurements, chest: 41 } };

  it('owner corrects any profile; 200 with the saved profile', async () => {
    await logInAs(owner);
    vi.mocked(service.getProfile).mockResolvedValue(profile);
    vi.mocked(service.updateProfile).mockResolvedValue({ ...profile, notes: 'Loose fit' });

    const res = await putRoute(jsonRequest('PUT', '/api/profiles/10', body), routeContext({ id: '10' }));

    expect(res.status).toBe(200);
    expect((await res.json()).profile.notes).toBe('Loose fit');
    expect(service.updateProfile).toHaveBeenCalledWith(profile, body);
  });

  it("403 when a customer edits someone else's profile", async () => {
    await logInAs({ ...customerUser, id: 4 });
    vi.mocked(service.getProfile).mockResolvedValue(profile);
    const res = await putRoute(jsonRequest('PUT', '/api/profiles/10', body), routeContext({ id: '10' }));
    expect(res.status).toBe(403);
    expect(service.updateProfile).not.toHaveBeenCalled();
  });

  it('the customer who owns it can correct it', async () => {
    await logInAs(customerUser);
    vi.mocked(service.getProfile).mockResolvedValue(profile);
    vi.mocked(service.updateProfile).mockResolvedValue(profile);
    expect((await putRoute(jsonRequest('PUT', '/api/profiles/10', body), routeContext({ id: '10' }))).status).toBe(200);
  });

  it('404 for a missing profile, 400 for a bad id, 403 for a karigar', async () => {
    await logInAs(owner);
    vi.mocked(service.getProfile).mockRejectedValue(AppError.notFound('Measurement profile not found', 'PROFILE_NOT_FOUND'));
    expect((await putRoute(jsonRequest('PUT', '/api/profiles/99', body), routeContext({ id: '99' }))).status).toBe(404);
    expect((await putRoute(jsonRequest('PUT', '/api/profiles/abc', body), routeContext({ id: 'abc' }))).status).toBe(400);
    await logInAs(karigar);
    expect((await putRoute(jsonRequest('PUT', '/api/profiles/10', body), routeContext({ id: '10' }))).status).toBe(403);
  });
});
