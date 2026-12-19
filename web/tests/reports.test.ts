// Reports [B]: /api/reports/* Route Handlers, reports + csv services, query schemas
//
// Calls the exported Route Handlers directly, through the real services. Only
// the database is faked: db.query answers each report query with canned rows,
// and the CSV exports get a fake pool client whose cursor (pg-query-stream)
// streams canned rows. These tests check roles, query validation and
// defaults, the report totals, the streamed CSV (headers, BOM, formula
// escaping, connection release), the customer's own-orders filter, and that
// user input only travels as $1, $2 parameters.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  calls: [] as { sql: string; params: unknown[] }[],
  rows: {} as Record<string, unknown[]>,
  csvRows: [] as Record<string, unknown>[],
  released: [] as (Error | undefined)[],
}));

/** Picks canned rows by a word that only that report's SQL contains. */
function answer(sql: string, params: unknown[] = []) {
  state.calls.push({ sql, params });
  const key = sql.includes('generate_series($1::date')
    ? 'load'
    : sql.includes('FROM karigar_payouts kp')
      ? 'payouts'
      : sql.includes('WITH bounds')
        ? 'revenue'
        : sql.includes('owing_count')
          ? 'outstanding'
          : sql.includes('avgDays') || sql.includes('deliver_days')
            ? 'turnaround'
            : sql.includes('json_agg')
              ? 'customerOrders'
              : 'other';
  const rows = state.rows[key] ?? [];
  return Promise.resolve({ rows, rowCount: rows.length });
}

vi.mock('pg-query-stream', async () => {
  const { Readable } = await import('node:stream');
  // Stands in for the database cursor: a Readable of the canned rows.
  class FakeQueryStream extends Readable {
    text: string;
    values: unknown[];
    constructor(text: string, values: unknown[]) {
      super({ objectMode: true });
      this.text = text;
      this.values = values;
      state.calls.push({ sql: text, params: values });
      for (const row of state.csvRows) this.push(row);
      this.push(null);
    }
    override _read() {}
  }
  return { default: FakeQueryStream };
});

vi.mock('@/server/db', () => ({
  SHOP_TIME_ZONE: 'Asia/Karachi',
  SQL_TODAY: `(now() AT TIME ZONE 'Asia/Karachi')::date`,
  db: { query: (sql: string, params?: unknown[]) => answer(sql, params) },
  getPool: () => ({
    connect: async () => ({
      query: (submittable: unknown) => submittable,
      release: (err?: Error) => void state.released.push(err),
    }),
  }),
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

import { GET as loadRoute } from '@/app/api/reports/load/route';
import { GET as payoutsRoute } from '@/app/api/reports/payouts/route';
import { GET as revenueRoute } from '@/app/api/reports/revenue/route';
import { GET as turnaroundRoute } from '@/app/api/reports/turnaround/route';
import { GET as payoutsExportRoute } from '@/app/api/reports/payouts/export/route';
import { GET as ordersExportRoute } from '@/app/api/reports/orders/export/route';
import { listCustomerOrders } from '@/server/services/reports';
import { safeCell, safeFilename } from '@/server/services/csv';
import {
  addMonths,
  loadQuerySchema,
  monthsBetween,
  payoutsQuerySchema,
  rangeQuerySchema,
  revenueQuerySchema,
  shopToday,
} from '@/lib/validators/reports';
import { logAudit } from '@/server/logger';
import { resetRateLimits } from '@/server/http/rateLimit';
import { SESSION_COOKIE, signSession } from '@/server/auth/jwt';
import type { SessionUser } from '@/lib/validators/auth';
import { jsonRequest, routeContext } from './helpers';

const owner: SessionUser = { id: 1, name: 'Test Owner', role: 'owner' };
const karigar: SessionUser = { id: 2, name: 'Test Karigar', role: 'karigar' };
const customer: SessionUser = { id: 3, name: 'b-Ali', role: 'customer' };

type Route = (req: ReturnType<typeof jsonRequest>, ctx: ReturnType<typeof routeContext>) => Promise<Response>;
const call = (route: Route, path: string) => route(jsonRequest('GET', path), routeContext());

async function logInAs(user: SessionUser) {
  cookieStore.set(SESSION_COOKIE, await signSession(user));
}

/** Every SQL text the services sent: user input must never appear in it. */
const allSql = () => state.calls.map((c) => c.sql).join('\n');

beforeEach(async () => {
  vi.clearAllMocks();
  cookieStore.jar.clear();
  resetRateLimits();
  state.calls = [];
  state.rows = {};
  state.csvRows = [];
  state.released = [];
  await logInAs(owner);
});

// ---------------------------------------------------------------------------
// Query schemas and date helpers
// ---------------------------------------------------------------------------

describe('report query schemas', () => {
  it('counts "today" in Pakistan, not UTC', () => {
    // 20:00 UTC on the 18th is 01:00 on the 19th in Karachi (UTC+5).
    expect(shopToday(new Date('2026-12-18T20:00:00Z'))).toBe('2026-12-19');
    expect(shopToday(new Date('2026-12-18T18:59:00Z'))).toBe('2026-12-18');
  });

  it('steps months across a year end', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-03', -5)).toBe('2025-10');
    expect(monthsBetween('2026-07', '2026-12')).toBe(6);
  });

  it('fills defaults from today', () => {
    const today = '2026-12-19';
    expect(loadQuerySchema(today).parse({})).toEqual({ from: '2026-12-19', to: '2027-01-17' });
    expect(loadQuerySchema(today).parse({ from: '', to: '' })).toEqual({ from: '2026-12-19', to: '2027-01-17' });
    expect(payoutsQuerySchema(today).parse({})).toEqual({ month: '2026-12' });
    expect(revenueQuerySchema(today).parse({})).toEqual({ from: '2026-07', to: '2026-12' });
    expect(rangeQuerySchema(today, 30).parse({})).toEqual({ from: '2026-11-20', to: '2026-12-19', by: 'booked' });
  });

  it('refuses bad formats, reversed and over-long ranges', () => {
    expect(payoutsQuerySchema().safeParse({ month: '2026-13' }).success).toBe(false);
    expect(payoutsQuerySchema().safeParse({ month: '2026-1' }).success).toBe(false);
    expect(loadQuerySchema().safeParse({ from: '2026-02-30' }).success).toBe(false);
    expect(loadQuerySchema().safeParse({ from: '2026-12-10', to: '2026-12-01' }).success).toBe(false);
    expect(loadQuerySchema().safeParse({ from: '2026-01-01', to: '2026-04-03' }).success).toBe(false); // 93 days
    expect(loadQuerySchema().safeParse({ from: '2026-01-01', to: '2026-04-02' }).success).toBe(true); // 92 days
    expect(revenueQuerySchema().safeParse({ from: '2024-01', to: '2026-01' }).success).toBe(false); // 25 months
    expect(rangeQuerySchema().safeParse({ from: '2025-01-01', to: '2026-01-02' }).success).toBe(false); // 367 days
    expect(rangeQuerySchema().safeParse({ by: 'paid' }).error?.issues[0]?.message).toBe('by must be booked or due');
  });
});

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

describe('reports are owner only', () => {
  const routes: [string, Route, string][] = [
    ['load', loadRoute, '/api/reports/load'],
    ['payouts', payoutsRoute, '/api/reports/payouts'],
    ['revenue', revenueRoute, '/api/reports/revenue'],
    ['turnaround', turnaroundRoute, '/api/reports/turnaround'],
    ['payouts export', payoutsExportRoute, '/api/reports/payouts/export'],
    ['orders export', ordersExportRoute, '/api/reports/orders/export'],
  ];

  it.each(routes)('%s: 401 without a session, 403 for karigar and customer', async (_name, route, path) => {
    cookieStore.jar.clear();
    expect((await call(route, path)).status).toBe(401);
    for (const user of [karigar, customer]) {
      await logInAs(user);
      const res = await call(route, path);
      expect(res.status).toBe(403);
      expect((await res.json()).error.code).toBe('FORBIDDEN');
    }
    expect(state.calls).toHaveLength(0);
    expect(state.released).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// JSON reports
// ---------------------------------------------------------------------------

describe('GET /api/reports/load', () => {
  it('returns each day with totals: full and nearly full open days, busiest day', async () => {
    state.rows.load = [
      { date: '2027-03-25', capacity: 10, booked: 10, closed: false, closed_reason: null },
      { date: '2027-03-26', capacity: 10, booked: 8, closed: false, closed_reason: null },
      { date: '2027-03-27', capacity: 10, booked: 2, closed: false, closed_reason: null },
      { date: '2027-03-28', capacity: 10, booked: 0, closed: true, closed_reason: 'Eid' },
    ];
    const res = await call(loadRoute, '/api/reports/load?from=2027-03-25&to=2027-03-28');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = await res.json();
    expect(body.days).toHaveLength(4);
    expect(body.days[3]).toEqual({ date: '2027-03-28', capacity: 10, booked: 0, closed: true, closedReason: 'Eid' });
    expect(body.totals).toEqual({
      booked: 20,
      capacity: 30, // the closed day's capacity is left out
      fullDays: 1,
      nearlyFullDays: 1,
      peak: { date: '2027-03-25', booked: 10, capacity: 10 },
    });
    expect(state.calls[0]!.params).toEqual(['2027-03-25', '2027-03-28']);
  });

  it('400 for a bad date, and the value never reaches the SQL text', async () => {
    const res = await call(loadRoute, "/api/reports/load?from=2027-03-25'%3B%20DROP%20TABLE%20orders--");
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    expect(state.calls).toHaveLength(0);
  });
});

describe('GET /api/reports/payouts', () => {
  it('sums per karigar with paid and unpaid, for the whole month', async () => {
    state.rows.payouts = [
      { karigar_id: 2, name: 'Test Karigar', phone: '03000000002', pieces: 3, amount: 1800, paid: 600 },
      { karigar_id: 4, name: 'Test Karigar Two', phone: '03000000004', pieces: 1, amount: 500, paid: 0 },
    ];
    const res = await call(payoutsRoute, '/api/reports/payouts?month=2026-11');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.month).toBe('2026-11');
    expect(body.karigars[0]).toMatchObject({ karigarId: 2, amount: 1800, paid: 600, unpaid: 1200 });
    expect(body.totals).toEqual({ pieces: 4, amount: 2300, paid: 600, unpaid: 1700 });
    expect(state.calls[0]!.params).toEqual(['2026-11-01', '2026-11-30']);
    expect(state.calls[0]!.sql).toContain('GROUP BY u.id');
  });

  it('a month with no delivered pieces is an empty report, not an error', async () => {
    const res = await call(payoutsRoute, '/api/reports/payouts?month=2027-02');
    const body = await res.json();
    expect(body).toEqual({ month: '2027-02', karigars: [], totals: { pieces: 0, amount: 0, paid: 0, unpaid: 0 } });
    expect(state.calls[0]!.params).toEqual(['2027-02-01', '2027-02-28']);
  });

  it('400 for month=2026-13', async () => {
    expect((await call(payoutsRoute, '/api/reports/payouts?month=2026-13')).status).toBe(400);
  });
});

describe('GET /api/reports/revenue', () => {
  it('returns months, totals and outstanding balances', async () => {
    state.rows.revenue = [
      { month: '2026-11', received: 14300, advance: 12500, balance: 1800, other: 0, booked: 30000, orders: 5 },
      { month: '2026-12', received: 15500, advance: 9000, balance: 4500, other: 2000, booked: 21000, orders: 4 },
    ];
    state.rows.outstanding = [
      { id: 7, order_no: 'SB-1007', customer_name: 'b-Ali', customer_phone: '03001234567', due_date: '2026-12-24', status: 'ready', total: 5000, paid: 2000, owing_count: 3, owing_total: 9000 },
    ];
    const res = await call(revenueRoute, '/api/reports/revenue?from=2026-11&to=2026-12');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totals).toEqual({ received: 29800, booked: 51000, orders: 9 });
    expect(body.outstanding.total).toBe(9000);
    expect(body.outstanding.count).toBe(3);
    expect(body.outstanding.orders[0]).toMatchObject({ orderNo: 'SB-1007', balance: 3000 });
    const revenueCall = state.calls.find((c) => c.sql.includes('WITH bounds'))!;
    expect(revenueCall.params).toEqual(['2026-11', '2026-12']);
    expect(revenueCall.sql).toContain("AT TIME ZONE 'Asia/Karachi'");
  });

  it('nothing owed gives zero, not null', async () => {
    const body = await (await call(revenueRoute, '/api/reports/revenue')).json();
    expect(body.outstanding).toEqual({ total: 0, count: 0, orders: [] });
  });
});

describe('GET /api/reports/turnaround', () => {
  it('averages days per garment and overall, and the on-time share', async () => {
    state.rows.turnaround = [
      { garment_code: 'kurta', garment_name: 'Kurta', pieces: 3, ready_pieces: 3, ready_days: 14, deliver_days: 20, on_time: 2 },
      { garment_code: 'pant', garment_name: 'Pant', pieces: 1, ready_pieces: 0, ready_days: null, deliver_days: 6, on_time: 1 },
    ];
    const body = await (await call(turnaroundRoute, '/api/reports/turnaround?from=2026-10-01&to=2026-12-19')).json();
    expect(body.garments[0]).toEqual({
      garmentCode: 'kurta',
      garmentName: 'Kurta',
      pieces: 3,
      avgDaysToReady: 4.7,
      avgDaysToDeliver: 6.7,
      onTime: 2,
      onTimePct: 67,
    });
    expect(body.garments[1].avgDaysToReady).toBeNull();
    expect(body.totals).toEqual({ pieces: 4, onTime: 3, onTimePct: 75, avgDaysToDeliver: 6.5 });
    expect(state.calls[0]!.params).toEqual(['2026-10-01', '2026-12-19']);
  });
});

// ---------------------------------------------------------------------------
// Streamed CSV exports
// ---------------------------------------------------------------------------

describe('CSV exports', () => {
  it('payouts: streams a CSV download with a BOM and header line, then releases the connection', async () => {
    state.csvRows = [
      { earned_on: '2026-11-24', karigar: 'Test Karigar', karigar_phone: '03000000002', order_no: 'SB-1001', garment: 'Pant', amount: 600, payout_status: 'unpaid', paid_at: null },
    ];
    const res = await call(payoutsExportRoute, '/api/reports/payouts/export?month=2026-11');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="karigar-payouts-2026-11.csv"');
    expect(res.headers.get('cache-control')).toBe('no-store');

    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 BOM for Excel
    const lines = new TextDecoder().decode(bytes.slice(3)).trim().split('\n');
    expect(lines[0]).toBe('Earned on,Karigar,Karigar phone,Order,Garment,Amount (Rs),Status,Paid at');
    expect(lines[1]).toBe('2026-11-24,Test Karigar,03000000002,SB-1001,Pant,600,unpaid,');
    expect(state.calls[0]!.params).toEqual(['2026-11-01', '2026-11-30']);
    expect(state.released).toEqual([undefined]); // returned to the pool, not discarded
    expect(logAudit).toHaveBeenCalledWith('report.exported', expect.objectContaining({ report: 'payouts', month: '2026-11' }));
  });

  it('orders: by=due goes in as $3, and a formula in a name is neutralised', async () => {
    state.csvRows = [
      { order_no: 'SB-1042', booked_on: '2026-12-01', due_date: '2026-12-20', status: 'ready', customer: '=HYPERLINK("http://x")', customer_phone: '03001234567', pieces: 2, garments: 'Kurta; Pant', total: 4500, paid: 1000, balance: 3500, delivered_at: null },
    ];
    const res = await call(ordersExportRoute, '/api/reports/orders/export?from=2026-12-01&to=2026-12-31&by=due');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="orders-due-2026-12-01-to-2026-12-31.csv"');
    const text = await res.text();
    expect(text).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(text).toContain('SB-1042,2026-12-01,2026-12-20,ready');
    expect(state.calls[0]!.params).toEqual(['2026-12-01', '2026-12-31', 'due']);
    expect(allSql()).not.toContain('2026-12-31');
  });

  it('orders: 400 for an unknown by, before any connection is taken', async () => {
    const res = await call(ordersExportRoute, '/api/reports/orders/export?by=paid');
    expect(res.status).toBe(400);
    expect(state.released).toHaveLength(0);
    expect(state.calls).toHaveLength(0);
  });

  it('safeCell and safeFilename', () => {
    for (const bad of ['=1+1', '+92300', '-5', '@SUM(A1)', '\tx']) expect(safeCell(bad)).toBe(`'${bad}`);
    expect(safeCell('03001234567')).toBe('03001234567');
    expect(safeCell('Ali Khan')).toBe('Ali Khan');
    expect(safeFilename('orders"; rm -rf.csv')).toBe('orders___rm_-rf.csv');
  });
});

// ---------------------------------------------------------------------------
// Customer "My orders"
// ---------------------------------------------------------------------------

describe('listCustomerOrders', () => {
  it("filters by the customer's own id and works out the balance", async () => {
    state.rows.customerOrders = [
      { id: 9, order_no: 'SB-1009', booked_on: '2026-12-01', due_date: '2026-12-20', status: 'ready', total: 4500, paid: 1000, delivered_on: null, items: [{ id: 1, garmentName: 'Kurta', status: 'ready', price: 4500 }] },
      { id: 8, order_no: 'SB-1008', booked_on: '2026-11-01', due_date: '2026-11-10', status: 'cancelled', total: 3000, paid: 500, delivered_on: null, items: [] },
    ];
    const orders = await listCustomerOrders(3);
    expect(state.calls[0]!.params).toEqual([3]);
    expect(state.calls[0]!.sql).toContain('WHERE o.customer_id = $1');
    expect(orders[0]).toMatchObject({ orderNo: 'SB-1009', balance: 3500, items: [{ garmentName: 'Kurta' }] });
    expect(orders[1]!.balance).toBe(0); // cancelled orders owe nothing
  });
});
