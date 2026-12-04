// shop service [A]
//
// Shop settings, garment types and closed dates. Used by the /api/shop,
// /api/garment-types and /api/closed-dates Route Handlers and, directly, by
// the owner settings page (Server Component).

import 'server-only';
import { db, SQL_TODAY, withTransaction } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import type {
  ClosedDate,
  FieldDefinition,
  GarmentType,
  GarmentTypeUpdate,
  Shop,
  ShopUpdate,
} from '@/lib/validators/shop';

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------

interface ShopRow {
  name: string;
  phone: string | null;
  address: string | null;
  daily_capacity: number;
  updated_at: Date;
}

const toShop = (r: ShopRow): Shop => ({
  name: r.name,
  phone: r.phone,
  address: r.address,
  dailyCapacity: r.daily_capacity,
  updatedAt: r.updated_at.toISOString(),
});

export async function getShop(): Promise<Shop> {
  const { rows } = await db.query<ShopRow>(
    'SELECT name, phone, address, daily_capacity, updated_at FROM shop WHERE id = 1',
  );
  if (!rows[0]) throw AppError.notFound('The shop has not been set up yet. Save the settings first.', 'SHOP_NOT_SET_UP');
  return toShop(rows[0]);
}

/**
 * Saves the settings (creating the single shop row if needed).
 *
 * A new daily capacity also applies to upcoming days that already have
 * bookings, but never below what is already booked on a day.
 */
export async function updateShop(input: ShopUpdate): Promise<Shop> {
  return withTransaction(async (tx) => {
    const { rows } = await tx.query<ShopRow>(
      `INSERT INTO shop (id, name, phone, address, daily_capacity)
       VALUES (1, $1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE
         SET name = EXCLUDED.name,
             phone = EXCLUDED.phone,
             address = EXCLUDED.address,
             daily_capacity = EXCLUDED.daily_capacity
       RETURNING name, phone, address, daily_capacity, updated_at`,
      [input.name, input.phone, input.address, input.dailyCapacity],
    );
    await tx.query(
      `UPDATE day_capacity
          SET capacity = GREATEST($1::int, booked_pieces)
        WHERE date >= ${SQL_TODAY}`,
      [input.dailyCapacity],
    );
    return toShop(rows[0]!);
  });
}

// ---------------------------------------------------------------------------
// Garment types
// ---------------------------------------------------------------------------

interface GarmentRow {
  code: string;
  name: string;
  field_definitions: FieldDefinition[];
  customer_price: number;
  karigar_rate: number;
  is_active: boolean;
  sort_order: number;
}

const GARMENT_COLUMNS = 'code, name, field_definitions, customer_price, karigar_rate, is_active, sort_order';

function toGarment(r: GarmentRow, withRate: boolean): GarmentType {
  return {
    code: r.code,
    name: r.name,
    fieldDefinitions: r.field_definitions,
    customerPrice: r.customer_price,
    ...(withRate ? { karigarRate: r.karigar_rate } : {}),
    isActive: r.is_active,
    sortOrder: r.sort_order,
  };
}

/**
 * Owner: every type, with karigar rates.
 * Everyone else: active types only, and without karigar rates (internal pay).
 */
export async function listGarmentTypes({ forOwner }: { forOwner: boolean }): Promise<GarmentType[]> {
  const { rows } = await db.query<GarmentRow>(
    `SELECT ${GARMENT_COLUMNS} FROM garment_types
      ${forOwner ? '' : 'WHERE is_active'}
      ORDER BY sort_order, name`,
  );
  return rows.map((r) => toGarment(r, forOwner));
}

/** PUT semantics: replace the type with this code, or create it. */
export async function upsertGarmentType(
  code: string,
  input: GarmentTypeUpdate,
): Promise<{ garmentType: GarmentType; created: boolean }> {
  const { rows } = await db.query<GarmentRow & { created: boolean }>(
    `INSERT INTO garment_types (code, name, field_definitions, customer_price, karigar_rate, is_active, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (code) DO UPDATE
       SET name = EXCLUDED.name,
           field_definitions = EXCLUDED.field_definitions,
           customer_price = EXCLUDED.customer_price,
           karigar_rate = EXCLUDED.karigar_rate,
           is_active = EXCLUDED.is_active,
           sort_order = EXCLUDED.sort_order
     RETURNING ${GARMENT_COLUMNS}, (xmax = 0) AS created`,
    [
      code,
      input.name,
      JSON.stringify(input.fieldDefinitions),
      input.customerPrice,
      input.karigarRate,
      input.isActive,
      input.sortOrder,
    ],
  );
  const row = rows[0]!;
  return { garmentType: toGarment(row, true), created: row.created };
}

// ---------------------------------------------------------------------------
// Closed dates
// ---------------------------------------------------------------------------

/** Today in the shop's time zone as YYYY-MM-DD (e.g. the earliest date a form should offer). */
export async function getShopToday(): Promise<string> {
  const { rows } = await db.query<{ today: string }>(`SELECT ${SQL_TODAY} AS today`);
  return rows[0]!.today;
}

/** Today and later, soonest first. */
export async function listUpcomingClosedDates(): Promise<ClosedDate[]> {
  const { rows } = await db.query<ClosedDate>(
    `SELECT date, reason FROM closed_dates WHERE date >= ${SQL_TODAY} ORDER BY date`,
  );
  return rows;
}

/**
 * Blocks bookings on a date.
 *
 * Takes the same day_capacity row lock as the booking transaction, so a
 * booking and a closure on the same day can't both succeed: whichever commits
 * second sees the other. (The booking service must check closed_dates after
 * locking that row.)
 */
export async function addClosedDate(date: string, reason: string | null): Promise<ClosedDate> {
  return withTransaction(async (tx) => {
    const { rows: past } = await tx.query<{ past: boolean }>(`SELECT $1::date < ${SQL_TODAY} AS past`, [date]);
    if (past[0]?.past) throw AppError.badRequest("Can't close a date in the past", [{ path: 'date', message: 'Pick today or a later date' }]);

    await tx.query(
      `INSERT INTO day_capacity (date, capacity, booked_pieces)
       VALUES ($1, COALESCE((SELECT daily_capacity FROM shop WHERE id = 1), 0), 0)
       ON CONFLICT (date) DO NOTHING`,
      [date],
    );
    const { rows: day } = await tx.query<{ booked_pieces: number }>(
      'SELECT booked_pieces FROM day_capacity WHERE date = $1 FOR UPDATE',
      [date],
    );
    const booked = day[0]?.booked_pieces ?? 0;
    if (booked > 0) {
      throw AppError.conflict(
        'DAY_HAS_ORDERS',
        `${booked} piece${booked === 1 ? ' is' : 's are'} already due on this date. Move those orders first.`,
        { bookedPieces: booked },
      );
    }

    const { rows } = await tx.query<ClosedDate>(
      `INSERT INTO closed_dates (date, reason) VALUES ($1, $2)
       ON CONFLICT (date) DO NOTHING
       RETURNING date, reason`,
      [date, reason],
    );
    if (!rows[0]) throw AppError.conflict('ALREADY_CLOSED', 'This date is already closed');
    return rows[0];
  });
}

export async function removeClosedDate(date: string): Promise<void> {
  const { rowCount } = await db.query('DELETE FROM closed_dates WHERE date = $1', [date]);
  if (!rowCount) throw AppError.notFound('This date is not closed');
}
