// Sign / verify JWT with jose [A]
//
// Token: HS256, signed with JWT_SECRET, lifetime JWT_EXPIRES_IN.
// Claims: sub = user id, role, name.
// src/middleware.ts verifies the same cookie and claims; keep them in step.

import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '@/server/env';
import { isRole, type SessionUser } from '@/lib/validators/auth';

export const SESSION_COOKIE = 'sb_session';

const ALG = 'HS256';
const ISSUER = 'silaibook';

let secretKey: Uint8Array | null = null;
function key(): Uint8Array {
  return (secretKey ??= new TextEncoder().encode(env().JWT_SECRET));
}

/** JWT_EXPIRES_IN ('30m', '12h', '1d') in seconds, for the cookie's Max-Age. */
export function sessionMaxAgeSeconds(): number {
  const match = /^(\d+)([smhd])$/.exec(env().JWT_EXPIRES_IN);
  const amount = Number(match?.[1] ?? 1);
  const unit = { s: 1, m: 60, h: 3600, d: 86_400 }[(match?.[2] ?? 'd') as 's' | 'm' | 'h' | 'd'];
  return amount * unit;
}

export async function signSession(user: SessionUser): Promise<string> {
  return new SignJWT({ role: user.role, name: user.name })
    .setProtectedHeader({ alg: ALG })
    .setSubject(String(user.id))
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(env().JWT_EXPIRES_IN)
    .sign(key());
}

/** The user in a valid token, or null if it is missing, expired, tampered with or malformed. */
export async function verifySession(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: [ALG], issuer: ISSUER });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0 || !isRole(payload.role) || typeof payload.name !== 'string') return null;
    return { id, role: payload.role, name: payload.name };
  } catch {
    return null;
  }
}
