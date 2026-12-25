// Dev test data (seed) and clean demo data (seed:demo) [A + B]
//
//   npm run seed         test accounts from the README + sample orders (dev branch)
//   npm run seed:demo    demo accounts + sample orders (main branch, Owais only)
//                        needs DEMO_PASSWORD (at least 10 characters)
//
// Safe to run more than once:
// - shop and garment types are only inserted if missing (owner edits are kept)
// - accounts are upserted by phone, so test passwords are reset to the README values
// - sample orders are only created when the orders table is empty
//
// Uses its own pg Client instead of src/server/db.ts: that module imports
// "server-only", which throws outside Next.js.

import { Client } from 'pg';
import bcrypt from 'bcryptjs';

type Role = 'owner' | 'karigar' | 'customer';
type Status = 'booked' | 'cutting' | 'stitching' | 'ready' | 'alteration_requested' | 'delivered' | 'cancelled';

// ---------------------------------------------------------------------------
// Reference data (same in both modes)
// ---------------------------------------------------------------------------

/** [key, label, typical value in inches]. The typical value is only used to make sample measurements. */
type Field = [key: string, label: string, typical: number];

interface GarmentSeed {
  code: string;
  name: string;
  customerPrice: number;
  karigarRate: number;
  fields: Field[];
}

const GARMENTS: GarmentSeed[] = [
  {
    code: 'shalwar_kameez',
    name: 'Shalwar Kameez',
    customerPrice: 2500,
    karigarRate: 900,
    fields: [
      ['kameez_length', 'Kameez length', 40],
      ['chest', 'Chest', 40],
      ['waist', 'Waist', 36],
      ['hip', 'Hip', 40],
      ['shoulder', 'Shoulder', 18],
      ['sleeve', 'Sleeve', 24],
      ['collar', 'Collar', 15.5],
      ['cuff', 'Cuff', 9],
      ['shalwar_length', 'Shalwar length', 39],
      ['pancha', 'Pancha', 8],
    ],
  },
  {
    code: 'kurta',
    name: 'Kurta',
    customerPrice: 1800,
    karigarRate: 600,
    fields: [
      ['length', 'Length', 40],
      ['chest', 'Chest', 40],
      ['waist', 'Waist', 36],
      ['shoulder', 'Shoulder', 18],
      ['sleeve', 'Sleeve', 24],
      ['collar', 'Collar', 15.5],
      ['cuff', 'Cuff', 9],
    ],
  },
  {
    code: 'waistcoat',
    name: 'Waistcoat',
    customerPrice: 3000,
    karigarRate: 1100,
    fields: [
      ['length', 'Length', 27],
      ['chest', 'Chest', 40],
      ['waist', 'Waist', 36],
      ['shoulder', 'Shoulder', 17],
      ['collar', 'Collar', 15.5],
    ],
  },
  {
    code: 'pant',
    name: 'Pant',
    customerPrice: 1500,
    karigarRate: 500,
    fields: [
      ['length', 'Length', 40],
      ['waist', 'Waist', 34],
      ['hip', 'Hip', 40],
      ['thigh', 'Thigh', 24],
      ['knee', 'Knee', 18],
      ['bottom', 'Bottom', 15],
    ],
  },
  {
    code: 'ladies_suit',
    name: "Ladies' Suit",
    customerPrice: 3000,
    karigarRate: 1000,
    fields: [
      ['shirt_length', 'Shirt length', 38],
      ['chest', 'Chest', 36],
      ['waist', 'Waist', 32],
      ['hip', 'Hip', 38],
      ['shoulder', 'Shoulder', 14.5],
      ['sleeve', 'Sleeve', 21],
      ['armhole', 'Armhole', 8.5],
      ['trouser_length', 'Trouser length', 37],
      ['bottom', 'Bottom', 6],
    ],
  },
  {
    code: 'sherwani',
    name: 'Sherwani',
    customerPrice: 12000,
    karigarRate: 4000,
    fields: [
      ['length', 'Length', 44],
      ['chest', 'Chest', 40],
      ['waist', 'Waist', 36],
      ['hip', 'Hip', 41],
      ['shoulder', 'Shoulder', 18],
      ['sleeve', 'Sleeve', 25],
      ['collar', 'Collar', 15.5],
    ],
  },
];

// ---------------------------------------------------------------------------
// Accounts (differ per mode)
// ---------------------------------------------------------------------------

interface UserSeed {
  name: string;
  phone: string;
  /** null = walk-in customer without a login */
  password: string | null;
}

interface Dataset {
  label: string;
  shop: { name: string; phone: string; address: string; dailyCapacity: number };
  owner: UserSeed;
  /** Two karigars: sample orders assign pieces to index 0 and 1. */
  karigars: [UserSeed, UserSeed];
  /** Four customers: sample orders refer to them by index. Give index 0 a password. */
  customers: [UserSeed, UserSeed, UserSeed, UserSeed];
}

function devDataset(): Dataset {
  return {
    label: 'dev test data',
    shop: { name: 'SilaiBook Tailors (dev)', phone: '03000000001', address: 'Main Bazaar, Islamabad', dailyCapacity: 12 },
    // Must match the "Test Accounts" table in the README.
    owner: { name: 'Test Owner', phone: '03000000001', password: 'owner123' },
    karigars: [
      { name: 'Test Karigar', phone: '03000000002', password: 'karigar123' },
      { name: 'Test Karigar Two', phone: '03000000004', password: 'karigar123' },
    ],
    customers: [
      { name: 'Test Customer', phone: '03000000003', password: 'customer123' },
      { name: 'Ahmed Raza', phone: '03000000011', password: null },
      { name: 'Sana Iqbal', phone: '03000000012', password: null },
      { name: 'Bilal Khan', phone: '03000000013', password: null },
    ],
  };
}

function demoDataset(): Dataset {
  const password = process.env.DEMO_PASSWORD ?? '';
  if (password.length < 10) {
    fail('seed:demo needs DEMO_PASSWORD (at least 10 characters). It is used for the demo owner, karigars and customer.');
  }
  return {
    label: 'demo data',
    shop: { name: 'Rafiq Tailors', phone: '03115550100', address: 'Shop 12, Blue Area, Islamabad', dailyCapacity: 15 },
    owner: { name: 'Muhammad Rafiq', phone: '03115550100', password },
    karigars: [
      { name: 'Javed Akhtar', phone: '03115550101', password },
      { name: 'Imran Shah', phone: '03115550102', password },
    ],
    customers: [
      { name: 'Ayesha Malik', phone: '03215550110', password },
      { name: 'Usman Tariq', phone: '03215550111', password: null },
      { name: 'Fatima Noor', phone: '03215550112', password: null },
      { name: 'Hamza Ali', phone: '03215550113', password: null },
    ],
  };
}

// ---------------------------------------------------------------------------
// Sample orders (same shape in both modes). Days are relative to today.
// ---------------------------------------------------------------------------

interface SampleOrder {
  customer: 0 | 1 | 2 | 3;
  /** garment code + which karigar (0/1) has the piece, if assigned */
  items: { garment: string; karigar?: 0 | 1; notes?: string }[];
  status: Status;
  bookedDaysAgo: number;
  dueInDays: number;
  advance: number;
  notes?: string;
}

const SAMPLE_ORDERS: SampleOrder[] = [
  // Booked, due in 5 days
  { customer: 0, items: [{ garment: 'shalwar_kameez' }, { garment: 'kurta' }], status: 'booked', bookedDaysAgo: 0, dueInDays: 5, advance: 2000 },
  // In stitching, due today
  { customer: 1, items: [{ garment: 'waistcoat', karigar: 0 }], status: 'stitching', bookedDaysAgo: 6, dueInDays: 0, advance: 1000 },
  // Overdue: still at cutting, due 2 days ago
  { customer: 3, items: [{ garment: 'shalwar_kameez', karigar: 1, notes: 'Double stitching on collar' }], status: 'cutting', bookedDaysAgo: 9, dueInDays: -2, advance: 1000 },
  // Ready but not collected, balance due
  { customer: 2, items: [{ garment: 'ladies_suit', karigar: 0 }, { garment: 'ladies_suit', karigar: 1 }], status: 'ready', bookedDaysAgo: 8, dueInDays: -1, advance: 3000 },
  // Delivered and fully paid: produces karigar payouts
  { customer: 1, items: [{ garment: 'pant', karigar: 1 }, { garment: 'kurta', karigar: 0 }], status: 'delivered', bookedDaysAgo: 14, dueInDays: -7, advance: 1500 },
  // Cancelled before cutting
  { customer: 0, items: [{ garment: 'kurta' }], status: 'cancelled', bookedDaysAgo: 3, dueInDays: 3, advance: 0, notes: 'Customer changed fabric' },
  // Sent back for alteration
  { customer: 3, items: [{ garment: 'sherwani', karigar: 0, notes: 'Golden buttons, customer to bring fabric' }], status: 'alteration_requested', bookedDaysAgo: 10, dueInDays: 12, advance: 6000, notes: 'Wedding on the 20th' },
];

/**
 * seed:demo only: about six weeks of finished work, so the payout, money and
 * delivery time reports have something to show from the first minute.
 */
const DELIVERED_HISTORY: SampleOrder[] = Array.from({ length: 18 }, (_, i) => {
  const garments = ['kurta', 'shalwar_kameez', 'pant', 'waistcoat', 'ladies_suit'];
  const bookedDaysAgo = 44 - i * 2;
  const items: SampleOrder['items'] = [{ garment: garments[i % garments.length]!, karigar: i % 2 === 0 ? 0 : 1 }];
  if (i % 3 === 0) items.push({ garment: garments[(i + 2) % garments.length]!, karigar: i % 2 === 0 ? 1 : 0 });
  return {
    customer: (i % 4) as SampleOrder['customer'],
    items,
    status: 'delivered',
    bookedDaysAgo,
    // Most were ready in time; every sixth was a day late.
    dueInDays: -bookedDaysAgo + (i % 6 === 5 ? 3 : 6),
    advance: 1000,
  };
});

/** Item steps after "booked" for each final status. Order-level delivered/cancelled are added separately. */
const ITEM_PATH: Record<Status, Status[]> = {
  booked: [],
  cutting: ['cutting'],
  stitching: ['cutting', 'stitching'],
  ready: ['cutting', 'stitching', 'ready'],
  alteration_requested: ['cutting', 'stitching', 'ready', 'alteration_requested'],
  delivered: ['cutting', 'stitching', 'ready'],
  cancelled: [],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fail(message: string): never {
  console.error(`[seed] ${message}`);
  process.exit(1);
}

/** Local calendar date `days` from today as YYYY-MM-DD. */
function day(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

/** A moment `days` from today at `hour`:00, never in the future. */
function at(days: number, hour: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  const now = new Date();
  return d < now ? d : now;
}

/** Plausible measurements: typical value nudged per customer, rounded to 0.25". */
function sampleMeasurements(garment: GarmentSeed, customerIndex: number): Record<string, number> {
  const out: Record<string, number> = {};
  garment.fields.forEach(([key, , typical], i) => {
    const nudge = (((customerIndex * 7 + i * 3) % 5) - 2) * 0.5;
    out[key] = Math.round((typical + nudge) * 4) / 4;
  });
  return out;
}

// ---------------------------------------------------------------------------
// Seed steps
// ---------------------------------------------------------------------------

async function upsertUser(db: Client, user: UserSeed, role: Role): Promise<number> {
  const hash = user.password ? await bcrypt.hash(user.password, 10) : null;
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO users (name, phone, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (phone) DO UPDATE
       SET name = EXCLUDED.name,
           password_hash = EXCLUDED.password_hash,
           role = EXCLUDED.role,
           is_active = true
     RETURNING id`,
    [user.name, user.phone, hash, role],
  );
  return rows[0]!.id;
}

async function seedReferenceData(db: Client, data: Dataset): Promise<void> {
  await db.query(
    `INSERT INTO shop (id, name, phone, address, daily_capacity)
     VALUES (1, $1, $2, $3, $4)
     ON CONFLICT (id) DO NOTHING`,
    [data.shop.name, data.shop.phone, data.shop.address, data.shop.dailyCapacity],
  );

  for (const [i, g] of GARMENTS.entries()) {
    const fieldDefinitions = g.fields.map(([key, label]) => ({ key, label, unit: 'in' }));
    await db.query(
      `INSERT INTO garment_types (code, name, field_definitions, customer_price, karigar_rate, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (code) DO NOTHING`,
      [g.code, g.name, JSON.stringify(fieldDefinitions), g.customerPrice, g.karigarRate, i + 1],
    );
  }
}

async function findOrCreateProfile(db: Client, customerId: number, customerIndex: number, garment: GarmentSeed) {
  const existing = await db.query<{ id: number; measurements: Record<string, number> }>(
    `SELECT id, measurements FROM measurement_profiles
      WHERE customer_id = $1 AND garment_code = $2
      ORDER BY taken_at DESC LIMIT 1`,
    [customerId, garment.code],
  );
  if (existing.rows[0]) return existing.rows[0];

  const measurements = sampleMeasurements(garment, customerIndex);
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO measurement_profiles (customer_id, garment_code, label, measurements, taken_at)
     VALUES ($1, $2, 'Self', $3, $4)
     RETURNING id`,
    [customerId, garment.code, JSON.stringify(measurements), at(-30 + customerIndex, 11)],
  );
  return { id: rows[0]!.id, measurements };
}

async function seedSampleOrders(
  db: Client,
  shopName: string,
  ownerId: number,
  karigarIds: number[],
  customers: { id: number; phone: string }[],
  samples: SampleOrder[],
): Promise<number> {
  const { rows: rateRows } = await db.query<{ code: string; customer_price: number; karigar_rate: number }>(
    'SELECT code, customer_price, karigar_rate FROM garment_types',
  );
  const rates = new Map(rateRows.map((r) => [r.code, r]));

  for (const sample of samples) {
    const customer = customers[sample.customer]!;
    const bookedOn = -sample.bookedDaysAgo;
    const items = sample.items.map((item) => {
      const garment = GARMENTS.find((g) => g.code === item.garment);
      const rate = rates.get(item.garment);
      if (!garment || !rate) throw new Error(`Unknown garment in sample order: ${item.garment}`);
      return { ...item, garment, price: rate.customer_price, karigarRate: rate.karigar_rate };
    });
    const total = items.reduce((sum, item) => sum + item.price, 0);

    // Timeline: booking at 10:00, then one step per day, never past "now".
    const steps = ITEM_PATH[sample.status];
    const stepAt = (i: number) => at(bookedOn + i, 10 + (i % 6));
    const readyStep = steps.indexOf('ready');
    const finalAt = stepAt(steps.length + 1);

    const { rows } = await db.query<{ id: number; order_no: string }>(
      `INSERT INTO orders (customer_id, booked_on, due_date, status, total, notes, created_by, delivered_at, cancelled_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, order_no`,
      [
        customer.id,
        day(bookedOn),
        day(sample.dueInDays),
        sample.status,
        total,
        sample.notes ?? null,
        ownerId,
        sample.status === 'delivered' ? finalAt : null,
        sample.status === 'cancelled' ? finalAt : null,
        stepAt(0),
      ],
    );
    const order = rows[0]!;

    await db.query(
      `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, created_at)
       VALUES ($1, NULL, 'booked', $2, $3)`,
      [order.id, ownerId, stepAt(0)],
    );

    for (const item of items) {
      const profile = await findOrCreateProfile(db, customer.id, sample.customer, item.garment);
      const karigarId = item.karigar === undefined ? null : karigarIds[item.karigar]!;
      const itemStatus: Status = sample.status === 'delivered' ? 'delivered' : sample.status === 'cancelled' ? 'cancelled' : sample.status;

      const { rows: itemRows } = await db.query<{ id: number }>(
        `INSERT INTO order_items (order_id, garment_code, profile_id, measurements, karigar_id, status, price, karigar_rate, design_notes, ready_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id`,
        [
          order.id,
          item.garment.code,
          profile.id,
          JSON.stringify(profile.measurements),
          karigarId,
          itemStatus,
          item.price,
          item.karigarRate,
          item.notes ?? null,
          readyStep >= 0 ? stepAt(readyStep + 1) : null,
          stepAt(0),
        ],
      );
      const itemId = itemRows[0]!.id;

      // Item-level history: booked -> cutting -> ... (done by the karigar if assigned)
      let from: Status = 'booked';
      for (const [i, to] of steps.entries()) {
        const by = to === 'alteration_requested' ? ownerId : (karigarId ?? ownerId);
        await db.query(
          `INSERT INTO order_status_history (order_id, order_item_id, from_status, to_status, changed_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [order.id, itemId, from, to, by, stepAt(i + 1)],
        );
        from = to;
      }

      if (sample.status === 'delivered' && karigarId !== null) {
        await db.query(
          `INSERT INTO karigar_payouts (order_item_id, karigar_id, amount, earned_on, created_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [itemId, karigarId, item.karigarRate, day(bookedOn + steps.length + 1), finalAt],
        );
      }
    }

    // Order-level transitions
    if (sample.status === 'delivered' || sample.status === 'cancelled') {
      await db.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by, note, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.id, sample.status === 'delivered' ? 'ready' : 'booked', sample.status, ownerId, sample.notes ?? null, finalAt],
      );
    }

    // Payments: advance at booking, balance on delivery
    if (sample.advance > 0) {
      await db.query(
        `INSERT INTO payments (order_id, amount, method, kind, received_by, created_at)
         VALUES ($1, $2, 'cash', 'advance', $3, $4)`,
        [order.id, Math.min(sample.advance, total), ownerId, stepAt(0)],
      );
    }
    if (sample.status === 'delivered' && total > sample.advance) {
      await db.query(
        `INSERT INTO payments (order_id, amount, method, kind, received_by, created_at)
         VALUES ($1, $2, 'jazzcash', 'balance', $3, $4)`,
        [order.id, total - sample.advance, ownerId, finalAt],
      );
    }

    // SMS queued by the order.ready event
    if (sample.status === 'ready' || sample.status === 'delivered') {
      await db.query(
        `INSERT INTO sms_outbox (order_id, phone, body, status, attempts, created_at, sent_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          order.id,
          customer.phone,
          `Your order ${order.order_no} is ready for pickup at ${shopName}.`,
          sample.status === 'delivered' ? 'sent' : 'pending',
          sample.status === 'delivered' ? 1 : 0,
          stepAt(readyStep + 1),
          sample.status === 'delivered' ? stepAt(readyStep + 1) : null,
        ],
      );
    }
  }

  // day_capacity must agree with the orders just created (cancelled pieces free their slot).
  await db.query(`
    INSERT INTO day_capacity (date, capacity, booked_pieces)
    SELECT o.due_date, GREATEST(s.daily_capacity, count(*)::int), count(*)::int
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
     CROSS JOIN shop s
     WHERE o.status <> 'cancelled'
     GROUP BY o.due_date, s.daily_capacity
    ON CONFLICT (date) DO UPDATE
      SET booked_pieces = EXCLUDED.booked_pieces,
          capacity = GREATEST(day_capacity.capacity, EXCLUDED.booked_pieces)
  `);

  return samples.length;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const demo = process.argv.includes('--demo');

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) fail('DATABASE_URL is not set. Run inside Docker (docker compose exec web npm run seed) or export it first.');
  if (!demo && process.env.NODE_ENV === 'production') {
    fail('Refusing to load test accounts with NODE_ENV=production. Use npm run seed:demo for the main branch.');
  }

  const data = demo ? demoDataset() : devDataset();
  const db = new Client({ connectionString, application_name: 'silaibook-seed' });
  await db.connect();

  try {
    await db.query('BEGIN');

    await seedReferenceData(db, data);

    const ownerId = await upsertUser(db, data.owner, 'owner');
    const karigarIds = [
      await upsertUser(db, data.karigars[0], 'karigar'),
      await upsertUser(db, data.karigars[1], 'karigar'),
    ];
    const customers: { id: number; phone: string }[] = [];
    for (const c of data.customers) customers.push({ id: await upsertUser(db, c, 'customer'), phone: c.phone });

    // A closed day three weeks out, clear of every sample due date.
    await db.query(
      `INSERT INTO closed_dates (date, reason) VALUES ($1, $2) ON CONFLICT (date) DO NOTHING`,
      [day(21), 'Shop closed (sample)'],
    );

    const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM orders');
    let created = 0;
    if (rows[0]!.n === 0) {
      const { rows: shopRows } = await db.query<{ name: string }>('SELECT name FROM shop WHERE id = 1');
      created = await seedSampleOrders(db, shopRows[0]!.name, ownerId, karigarIds, customers, demo ? [...DELIVERED_HISTORY, ...SAMPLE_ORDERS] : SAMPLE_ORDERS);
    }

    await db.query('COMMIT');

    console.log(`[seed] ${data.label} loaded.`);
    console.log(
      created > 0
        ? `[seed] Created ${created} sample orders.`
        : '[seed] Orders already exist, so no sample orders were added.',
    );
    console.log('[seed] Logins:');
    const logins = [
      ['owner', data.owner],
      ...data.karigars.map((k) => ['karigar', k] as const),
      ...data.customers.filter((c) => c.password).map((c) => ['customer', c] as const),
    ] as const;
    for (const [role, user] of logins) {
      console.log(`         ${role.padEnd(8)} ${user.phone}  ${demo ? '(DEMO_PASSWORD)' : user.password}`);
    }
  } catch (err) {
    await db.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await db.end();
  }
}

main().catch((err: unknown) => {
  console.error('[seed] Failed, nothing was changed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
