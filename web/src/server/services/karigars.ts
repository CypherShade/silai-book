// karigars service [C]
//
// Karigar accounts (owner), giving pieces to karigars (owner), the karigar's
// own work list, and the pay they earn when an order is delivered. Used by the /api/karigars Route Handlers and,
// directly, by the owner Karigars page and the karigar "My work" page
// (Server Components).
//
// Karigars are rows in `users` with role = 'karigar'. They are never deleted,
// only switched off (is_active = false), because old pieces and payouts point
// at them. Every query uses $1, $2 placeholders, never string-joined input.

import 'server-only';
import bcrypt from 'bcryptjs';
import { db, SQL_TODAY, withTransaction } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import type {
  AssignResult,
  CreateKarigarData,
  ItemPhoto,
  Karigar,
  KarigarOption,
  KarigarPiece,
  MeasurementLine,
  UpdateKarigarData,
  UpdateProfileData,
} from '@/lib/validators/karigar';
import type { FieldDefinition } from '@/lib/validators/shop';

const BCRYPT_ROUNDS = 10;

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

interface KarigarRow {
  id: number;
  name: string;
  phone: string;
  is_active: boolean;
  open_pieces: number;
}

/** Constant SQL, never user input. */
const KARIGAR_SELECT = `
  SELECT u.id, u.name, u.phone, u.is_active,
         (SELECT count(*) FROM order_items oi
           WHERE oi.karigar_id = u.id
             AND oi.status IN ('booked', 'cutting', 'stitching', 'alteration_requested')) AS open_pieces
    FROM users u
   WHERE u.role = 'karigar'`;

const toKarigar = (r: KarigarRow): Karigar => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  isActive: r.is_active,
  openPieces: r.open_pieces,
});

/** Every karigar: active ones first, then A-Z. */
export async function listKarigars(): Promise<Karigar[]> {
  const { rows } = await db.query<KarigarRow>(`${KARIGAR_SELECT} ORDER BY u.is_active DESC, u.name, u.id`);
  return rows.map(toKarigar);
}

async function getKarigar(id: number): Promise<Karigar> {
  const { rows } = await db.query<KarigarRow>(`${KARIGAR_SELECT} AND u.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Karigar not found', 'KARIGAR_NOT_FOUND');
  return toKarigar(rows[0]);
}

/** 409 PHONE_TAKEN if any other user (customer, karigar or owner) has this phone. */
async function assertPhoneFree(phone: string, exceptId = 0): Promise<void> {
  const { rows } = await db.query('SELECT id FROM users WHERE phone = $1 AND id <> $2', [phone, exceptId]);
  if (rows[0]) throw AppError.conflict('PHONE_TAKEN', 'Another account already uses this phone number.');
}

export async function createKarigar(input: CreateKarigarData): Promise<Karigar> {
  // UNIQUE(phone) still guards two requests at the same moment (23505 -> 409).
  await assertPhoneFree(input.phone);
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO users (name, phone, password_hash, role) VALUES ($1, $2, $3, 'karigar') RETURNING id`,
    [input.name, input.phone, await bcrypt.hash(input.password, BCRYPT_ROUNDS)],
  );
  return getKarigar(rows[0]!.id);
}

/** Changes only the fields that were sent. COALESCE keeps the old value for the others. */
export async function updateKarigar(id: number, input: UpdateKarigarData): Promise<Karigar> {
  await getKarigar(id);
  if (input.phone) await assertPhoneFree(input.phone, id);
  await db.query(
    `UPDATE users
        SET name = COALESCE($2, name),
            phone = COALESCE($3, phone),
            password_hash = COALESCE($4, password_hash),
            is_active = COALESCE($5, is_active)
      WHERE id = $1 AND role = 'karigar'`,
    [
      id,
      input.name ?? null,
      input.phone ?? null,
      input.password ? await bcrypt.hash(input.password, BCRYPT_ROUNDS) : null,
      input.isActive ?? null,
    ],
  );
  return getKarigar(id);
}

/** A karigar changes their own name and phone. 401 if the owner switched the account off. */
export async function updateOwnProfile(id: number, { name, phone }: UpdateProfileData): Promise<Karigar> {
  if (!(await getKarigar(id)).isActive) throw AppError.unauthorized('Your account is no longer active');
  return updateKarigar(id, { name, phone });
}

// ---------------------------------------------------------------------------
// Assignment
// ---------------------------------------------------------------------------

/**
 * Gives a piece to a karigar, gives it to another one, or takes it back (null).
 * Locks the order row like the workflow does, so a piece can't be delivered
 * and reassigned at the same moment.
 *
 * 404 ORDER_NOT_FOUND, ITEM_NOT_FOUND, KARIGAR_NOT_FOUND
 * 422 ITEM_CLOSED (delivered or cancelled), KARIGAR_INACTIVE,
 *     KARIGAR_REQUIRED (work has started, so someone must have the piece)
 */
export async function assignKarigar(orderId: number, itemId: number, karigarId: number | null): Promise<AssignResult> {
  return withTransaction(async (tx) => {
    const { rows: orders } = await tx.query('SELECT id FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!orders[0]) throw AppError.notFound('Order not found', 'ORDER_NOT_FOUND');

    const { rows: items } = await tx.query<{ status: string }>(
      'SELECT status FROM order_items WHERE id = $1 AND order_id = $2',
      [itemId, orderId],
    );
    const item = items[0];
    if (!item) throw AppError.notFound('This order has no such item', 'ITEM_NOT_FOUND');
    if (item.status === 'delivered' || item.status === 'cancelled') {
      throw AppError.unprocessable('ITEM_CLOSED', `This piece is already ${item.status}`);
    }

    let karigar: KarigarOption | null = null;
    if (karigarId === null) {
      if (item.status !== 'booked') {
        throw AppError.unprocessable('KARIGAR_REQUIRED', 'Work has started: choose another karigar instead');
      }
    } else {
      const { rows } = await tx.query<{ id: number; name: string; is_active: boolean }>(
        `SELECT id, name, is_active FROM users WHERE id = $1 AND role = 'karigar'`,
        [karigarId],
      );
      if (!rows[0]) throw AppError.notFound('Karigar not found', 'KARIGAR_NOT_FOUND');
      if (!rows[0].is_active) throw AppError.unprocessable('KARIGAR_INACTIVE', `${rows[0].name}'s account is switched off`);
      karigar = { id: rows[0].id, name: rows[0].name };
    }

    await tx.query('UPDATE order_items SET karigar_id = $2 WHERE id = $1', [itemId, karigarId]);
    return { item: { id: itemId, karigar } };
  });
}

// ---------------------------------------------------------------------------
// "My work"
// ---------------------------------------------------------------------------

/**
 * Puts the garment's field labels on a piece's saved measurements, in the
 * order of the measurement form. A field that was later removed from the
 * garment type still shows, under its key.
 */
export function labelMeasurements(values: Record<string, number>, fields: readonly FieldDefinition[]): MeasurementLine[] {
  const known = fields
    .filter((f) => values[f.key] !== undefined)
    .map((f) => ({ label: f.label, value: values[f.key]!, unit: f.unit }));
  const knownKeys = new Set(fields.map((f) => f.key));
  const others = Object.entries(values)
    .filter(([key]) => !knownKeys.has(key))
    .map(([key, value]) => ({ label: key.replaceAll('_', ' '), value, unit: 'in' }));
  return [...known, ...others];
}

/**
 * The pieces assigned to this karigar that are not delivered or cancelled,
 * soonest due first. A switched-off account gets an empty list.
 */
export async function listKarigarPieces(karigarId: number): Promise<KarigarPiece[]> {
  const { rows } = await db.query<{
    id: number;
    order_id: number;
    order_no: string;
    customer_name: string;
    due_date: string;
    garment_name: string;
    status: string;
    design_notes: string | null;
    order_notes: string | null;
    measurements: Record<string, number>;
    field_definitions: FieldDefinition[];
    photos: ItemPhoto[];
  }>(
    `SELECT oi.id, oi.order_id, o.order_no, c.name AS customer_name, o.due_date, g.name AS garment_name,
            oi.status, oi.design_notes, o.notes AS order_notes, oi.measurements, g.field_definitions,
            COALESCE((SELECT json_agg(json_build_object('id', p.id, 'url', p.url) ORDER BY p.id)
                        FROM item_photos p WHERE p.order_item_id = oi.id), '[]'::json) AS photos
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN users c ON c.id = o.customer_id
       JOIN users k ON k.id = oi.karigar_id AND k.is_active
       JOIN garment_types g ON g.code = oi.garment_code
      WHERE oi.karigar_id = $1
        AND oi.status NOT IN ('delivered', 'cancelled')
      ORDER BY o.due_date, oi.id`,
    [karigarId],
  );
  return rows.map((r) => ({
    id: r.id,
    orderId: r.order_id,
    orderNo: r.order_no,
    customerName: r.customer_name,
    dueDate: r.due_date,
    garmentName: r.garment_name,
    status: r.status,
    fabricNote: r.design_notes,
    orderNotes: r.order_notes,
    measurements: labelMeasurements(r.measurements, r.field_definitions),
    photos: r.photos,
  }));
}

// ---------------------------------------------------------------------------
// Payouts
// ---------------------------------------------------------------------------

/**
 * Writes what each karigar earned on a delivered order: one row per piece, at
 * the rate copied onto the piece when it was booked. Called by the
 * order.delivered listener.
 *
 * karigar_payouts.order_item_id is UNIQUE and ON CONFLICT skips a piece that
 * already has its row, so running this twice never pays twice.
 * Returns how many rows were written.
 */
export async function recordPayouts(orderId: number): Promise<number> {
  const { rowCount } = await db.query(
    `INSERT INTO karigar_payouts (order_item_id, karigar_id, amount, earned_on)
     SELECT oi.id, oi.karigar_id, oi.karigar_rate, ${SQL_TODAY}
       FROM order_items oi
      WHERE oi.order_id = $1
        AND oi.status = 'delivered'
        AND oi.karigar_id IS NOT NULL
     ON CONFLICT (order_item_id) DO NOTHING`,
    [orderId],
  );
  return rowCount ?? 0;
}
