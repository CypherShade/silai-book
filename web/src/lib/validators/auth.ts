// Zod: auth [A]
//
// Shared by the forms (React Hook Form + zodResolver) and the Route Handlers,
// so the browser and the server apply exactly the same rules.
// No server-only imports here: this file is bundled for the browser too.

import { z } from 'zod';

export const ROLES = ['owner', 'karigar', 'customer'] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Where each role lands after login (and when it opens a page of another role). */
export const ROLE_HOME: Record<Role, string> = {
  owner: '/owner',
  karigar: '/karigar/pieces',
  customer: '/customer/orders',
};

/** What the JWT carries and what Server Components get from getSession(). */
export interface SessionUser {
  id: number;
  name: string;
  role: Role;
}

/** What /api/auth/me, /login and /register return. */
export interface PublicUser extends SessionUser {
  phone: string;
}

/**
 * Pakistani mobile number, normalised to 03XXXXXXXXX.
 * Accepts "0300 1234567", "0300-1234567", "+92 300 1234567" and "923001234567".
 */
export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => {
    const digits = value.replace(/[\s()-]/g, '').replace(/^\+/, '');
    return digits.startsWith('92') ? `0${digits.slice(2)}` : digits;
  })
  .pipe(z.string().regex(/^03\d{9}$/, 'Enter a mobile number like 03001234567'));

/** bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently cut. */
const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters');

export const loginSchema = z.object({
  phone: phoneSchema,
  // No strength rules on login: just "something was typed".
  password: z.string().min(1, 'Enter your password').max(72),
});
export type LoginInput = z.input<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80, 'Name is too long'),
  phone: phoneSchema,
  password: newPassword,
});
export type RegisterInput = z.input<typeof registerSchema>;

/** POST /api/customers/:id/login: the first password of a customer the shop added. */
export const firstPasswordSchema = z.object({ password: newPassword });
export type FirstPasswordInput = z.input<typeof firstPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(72),
    newPassword,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ['newPassword'],
    message: 'New password must be different',
  });
export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
