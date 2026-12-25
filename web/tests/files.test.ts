// Files [C]: photo upload and delete, slip PDF
//
// Calls the exported Route Handlers directly, through the real storage and pdf
// services. The database and Cloudinary are faked; the PDF is really made.

import { PassThrough } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const state = vi.hoisted(() => ({
  photos: 0,
  /** Photos counted after the upload, when another upload won the race. */
  photosAfterUpload: null as number | null,
  orderStatus: 'booked',
  inserted: null as unknown[] | null,
  deleted: false,
  uploadFails: false,
  uploads: 0,
  destroyed: [] as string[],
}));

vi.mock('@/server/db', () => {
  const query = async (sql: string, params: unknown[] = []) => {
    const rows = (r: unknown[]) => ({ rows: r, rowCount: r.length });
    if (sql.includes('AS photos')) {
      const photos = state.uploads > 0 ? (state.photosAfterUpload ?? state.photos) : state.photos;
      return rows(params[0] === 7 && params[1] === 55 ? [{ status: state.orderStatus, photos }] : []);
    }
    if (sql.includes('INSERT INTO item_photos')) {
      state.inserted = params;
      return rows([{ id: 90, url: params[2] }]);
    }
    if (sql.includes('FOR UPDATE OF o')) return rows(params[0] === 90 ? [{ public_id: 'p/abc', status: state.orderStatus }] : []);
    if (sql.startsWith('DELETE FROM item_photos')) state.deleted = true;
    return rows([]);
  };
  return { SQL_TODAY: 'CURRENT_DATE', db: { query }, withTransaction: (fn: (tx: unknown) => unknown) => fn({ query }) };
});

vi.mock('cloudinary', () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload_stream: (_options: unknown, done: (error: unknown, result?: unknown) => void) => {
        const stream = new PassThrough();
        stream.on('finish', () => {
          state.uploads++;
          if (state.uploadFails) done({ message: 'Invalid Signature', http_code: 401 });
          else done(undefined, { public_id: 'p/abc', secure_url: 'https://res.cloudinary.com/x/image/upload/p/abc.png', width: 10, height: 20 });
        });
        return stream;
      },
      destroy: async (id: string) => void state.destroyed.push(id),
    },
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
vi.mock('@/server/services/shop', () => ({
  getShop: async () => ({ name: 'Test Tailors', phone: null, address: 'Main Bazaar' }),
}));
vi.mock('@/server/services/booking', () => ({
  getStatusToken: async () => '3f0c8a52-6b1d-4c7e-9a34-5d2e8f7b1c60',
  getBookedOrder: async (id: number) => ({
    id,
    orderNo: 'SB-1042',
    customer: { id: 3, name: 'c-Ali', phone: '03001234417' },
    bookedOn: '2026-12-20',
    dueDate: '2026-12-30',
    status: 'booked',
    total: 4500,
    paid: 1000,
    balance: 3500,
    items: Array.from({ length: 20 }, () => ({ garmentName: 'Kurta', fabricNote: 'Own cloth', price: 225 })),
  }),
}));

import { POST as uploadRoute } from '@/app/api/orders/[id]/items/[itemId]/photos/route';
import { DELETE as deleteRoute } from '@/app/api/photos/[id]/route';
import { GET as slipRoute } from '@/app/api/orders/[id]/slip/route';
import { printable, splitShopName, statusUrl, visualOrder } from '@/server/services/pdf';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import type { SessionUser } from '@/lib/validators/auth';
import { MAX_PHOTO_BYTES } from '@/lib/validators/photo';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const customer: SessionUser = { id: 3, name: 'c-Ali', role: 'customer' };
const otherCustomer: SessionUser = { id: 9, name: 'c-Other', role: 'customer' };

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (size = 100) => new File([new Uint8Array([...PNG, ...new Uint8Array(size)])], 'design.png', { type: 'image/png' });

function upload(file: File | null, { itemId = '7' } = {}) {
  const form = new FormData();
  if (file) form.set('photo', file);
  const req = new NextRequest(`http://localhost:3000/api/orders/55/items/${itemId}/photos`, { method: 'POST', body: form });
  return uploadRoute(req, routeContext({ id: '55', itemId }));
}
const remove = (id = '90') => deleteRoute(jsonRequest('DELETE', `/api/photos/${id}`), routeContext({ id }));
const slip = () => slipRoute(jsonRequest('GET', '/api/orders/55/slip'), routeContext({ id: '55' }));
const errorCode = async (res: Response) => (await res.json()).error.code;

beforeEach(() => {
  vi.stubEnv('CLOUDINARY_URL', 'cloudinary://key:not-a-real-secret@test-cloud');
  cookieStore.jar.clear();
  resetRateLimits();
  Object.assign(state, {
    photos: 0,
    photosAfterUpload: null,
    orderStatus: 'booked',
    inserted: null,
    deleted: false,
    uploadFails: false,
    uploads: 0,
    destroyed: [],
  });
});

describe('POST /api/orders/:id/items/:itemId/photos', () => {
  it('owner only', async () => {
    expect((await upload(png())).status).toBe(401);
    await logInAs(karigar);
    expect((await upload(png())).status).toBe(403);
  });

  it('uploads the photo and saves its address', async () => {
    await logInAs(owner);
    const res = await upload(png());
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ photo: { id: 90, url: 'https://res.cloudinary.com/x/image/upload/p/abc.png' } });
    expect(state.inserted).toEqual([7, 'p/abc', 'https://res.cloudinary.com/x/image/upload/p/abc.png', 10, 20, 108, 1]);
  });

  it('400 for no file, another type, too large, or a file that only pretends to be a photo', async () => {
    await logInAs(owner);
    expect((await upload(null)).status).toBe(400);
    expect((await upload(new File(['hello'], 'a.txt', { type: 'text/plain' }))).status).toBe(400);
    expect((await upload(png(MAX_PHOTO_BYTES))).status).toBe(400);
    expect((await upload(new File(['MZ not a photo'], 'a.png', { type: 'image/png' }))).status).toBe(400);
    expect(state.uploads).toBe(0);
  });

  it('422 for a fifth photo or a closed order, 404 for a wrong item, without uploading', async () => {
    await logInAs(owner);
    expect(await errorCode(await upload(png(), { itemId: '8' }))).toBe('ITEM_NOT_FOUND');
    state.photos = 4;
    expect(await errorCode(await upload(png()))).toBe('PHOTO_LIMIT');
    state.photos = 0;
    state.orderStatus = 'delivered';
    expect(await errorCode(await upload(png()))).toBe('ORDER_CLOSED');
    expect(state.uploads).toBe(0);
  });

  it('removes the uploaded file again if another upload took the last place meanwhile', async () => {
    await logInAs(owner);
    state.photos = 3;
    state.photosAfterUpload = 4;
    expect((await upload(png())).status).toBe(422);
    expect(state.inserted).toBeNull();
    expect(state.destroyed).toEqual(['p/abc']);
  });

  it('502 when Cloudinary refuses, and nothing is saved', async () => {
    await logInAs(owner);
    state.uploadFails = true;
    const res = await upload(png());
    expect(res.status).toBe(502);
    expect(await errorCode(res)).toBe('PHOTO_UPLOAD_FAILED');
    expect(state.inserted).toBeNull();
  });
});

describe('DELETE /api/photos/:id', () => {
  it('deletes the row and the file while the order is booked', async () => {
    await logInAs(owner);
    expect((await remove()).status).toBe(204);
    expect(state.deleted).toBe(true);
    expect(state.destroyed).toEqual(['p/abc']);
  });

  it('422 once work has started, 404 for a missing photo, 403 for a karigar', async () => {
    await logInAs(owner);
    state.orderStatus = 'cutting';
    expect(await errorCode(await remove())).toBe('ORDER_STARTED');
    expect(state.deleted).toBe(false);
    expect((await remove('91')).status).toBe(404);
    await logInAs(karigar);
    expect((await remove()).status).toBe(403);
  });
});

describe('GET /api/orders/:id/slip', () => {
  it('streams a real PDF to the owner and to the customer whose order it is', async () => {
    for (const user of [owner, customer]) {
      await logInAs(user);
      const res = await slip();
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('application/pdf');
      const bytes = Buffer.from(await res.arrayBuffer());
      expect(bytes.toString('latin1', 0, 5)).toBe('%PDF-');
      expect(bytes.toString('latin1').trimEnd().endsWith('%%EOF')).toBe(true);
    }
  });

  it("403 for another customer and for karigars, 401 logged out", async () => {
    expect((await slip()).status).toBe(401);
    await logInAs(otherCustomer);
    expect((await slip()).status).toBe(403);
    await logInAs(karigar);
    expect((await slip()).status).toBe(403);
  });

  it('the QR code opens the status page with the secret token only', () => {
    expect(statusUrl('3f0c8a52-6b1d-4c7e-9a34-5d2e8f7b1c60')).toBe('http://localhost:4002/s?t=3f0c8a52-6b1d-4c7e-9a34-5d2e8f7b1c60');
  });

  it('sets the shop name on two lines, keeping a very short first word with the next', () => {
    expect(splitShopName('Rafiq Tailors')).toEqual(['RAFIQ', 'TAILORS']);
    expect(splitShopName('Al Madina Tailors')).toEqual(['AL MADINA', 'TAILORS']);
    expect(splitShopName('Darzi')).toEqual(['DARZI', '']);
  });

  it('replaces letters the PDF font does not have', () => {
    expect(printable('Ali’s café 裁')).toBe("Ali's café ?");
    expect(printable('محمد علی')).toBe('محمد علی');
  });

  it('draws Urdu words from right to left, and English inside them from left to right', () => {
    const order = (text: string) =>
      visualOrder(text.split(' ').map((t) => ({ text: t, urdu: /[\u0600-\u06ff]/.test(t), spaced: true })))
        .map((t) => t.text)
        .join(' ');
    expect(order('Ali Raza')).toBe('Ali Raza');
    expect(order('محمد علی')).toBe('علی محمد');
    expect(order('Shop محمد علی')).toBe('Shop علی محمد');
    expect(order('سفید cotton suit 5 گز')).toBe('گز cotton suit 5 سفید');
  });
});
