// auth service: register, login, current user, change password [A]

import 'server-only';
import bcrypt from 'bcryptjs';
import { db } from '@/server/db';
import { AppError } from '@/server/http/AppError';
import type { PublicUser, Role } from '@/lib/validators/auth';

const BCRYPT_ROUNDS = 10;

// Compared against when the phone is unknown, so a wrong phone takes as long
// as a wrong password and response times don't reveal who has an account.
const DUMMY_HASH = bcrypt.hashSync('silaibook-timing-equaliser', BCRYPT_ROUNDS);

interface UserRow {
  id: number;
  name: string;
  phone: string;
  role: Role;
  is_active: boolean;
  password_hash: string | null;
}

function toPublic(row: Pick<UserRow, 'id' | 'name' | 'phone' | 'role'>): PublicUser {
  return { id: row.id, name: row.name, phone: row.phone, role: row.role };
}

/** Self-registration is for customers only. Staff accounts are created by the owner. */
export async function registerCustomer(input: { name: string; phone: string; password: string }): Promise<PublicUser> {
  const existing = await db.query<{ id: number }>('SELECT id FROM users WHERE phone = $1', [input.phone]);
  if (existing.rows[0]) {
    // Covers walk-in customers too: letting anyone "claim" a phone number already
    // on file would expose that customer's orders and measurements.
    throw AppError.conflict(
      'PHONE_TAKEN',
      'This number is already registered. Log in, or ask the shop to activate your account.',
    );
  }

  const hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const { rows } = await db.query<UserRow>(
    `INSERT INTO users (name, phone, password_hash, role)
     VALUES ($1, $2, $3, 'customer')
     RETURNING id, name, phone, role`,
    [input.name, input.phone, hash],
  );
  return toPublic(rows[0]!);
}

/** Returns the user, or throws one generic 401 for every kind of failure. */
export async function verifyLogin(phone: string, password: string): Promise<PublicUser> {
  const { rows } = await db.query<UserRow>(
    'SELECT id, name, phone, role, is_active, password_hash FROM users WHERE phone = $1',
    [phone],
  );
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !user.password_hash || !ok || !user.is_active) {
    throw AppError.unauthorized('Wrong phone number or password', 'INVALID_CREDENTIALS');
  }
  return toPublic(user);
}

/** Fresh from the database: null if the account was deleted or deactivated. */
export async function findActiveUser(id: number): Promise<PublicUser | null> {
  const { rows } = await db.query<UserRow>(
    'SELECT id, name, phone, role FROM users WHERE id = $1 AND is_active',
    [id],
  );
  return rows[0] ? toPublic(rows[0]) : null;
}

export async function changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
  const { rows } = await db.query<Pick<UserRow, 'password_hash'>>(
    'SELECT password_hash FROM users WHERE id = $1 AND is_active',
    [userId],
  );
  const hash = rows[0]?.password_hash;
  if (!hash || !(await bcrypt.compare(currentPassword, hash))) {
    throw AppError.badRequest('Current password is wrong', [{ path: 'currentPassword', message: 'Current password is wrong' }], 'WRONG_PASSWORD');
  }
  await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
    await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
    userId,
  ]);
}

/**
 * Gives a customer the shop added (walk-in) their first password, so they can
 * log in with the phone number on file. Only the owner may do this, and only
 * once: an existing password is never replaced.
 */
export async function createCustomerLogin(customerId: number, password: string): Promise<PublicUser> {
  const { rows } = await db.query<UserRow>(
    `UPDATE users SET password_hash = $1
      WHERE id = $2 AND role = 'customer' AND is_active AND password_hash IS NULL
      RETURNING id, name, phone, role`,
    [await bcrypt.hash(password, BCRYPT_ROUNDS), customerId],
  );
  if (rows[0]) return toPublic(rows[0]);

  const { rows: found } = await db.query<{ is_active: boolean }>(`SELECT is_active FROM users WHERE id = $1 AND role = 'customer'`, [customerId]);
  if (!found[0]) throw AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
  throw AppError.conflict('HAS_LOGIN', found[0].is_active ? 'This customer can already log in' : 'This account is switched off');
}
