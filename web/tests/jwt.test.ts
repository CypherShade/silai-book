// Session tokens: src/server/auth/jwt.ts [A]
import { describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import { sessionMaxAgeSeconds, signSession, verifySession } from '@/server/auth/jwt';

const user = { id: 7, name: 'Test Owner', role: 'owner' as const };
const key = new TextEncoder().encode(process.env.JWT_SECRET);

describe('signSession / verifySession', () => {
  it('round-trips the user', async () => {
    const token = await signSession(user);
    expect(await verifySession(token)).toEqual(user);
  });

  it('rejects a missing token', async () => {
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession('')).toBeNull();
  });

  it('rejects a tampered token', async () => {
    const token = await signSession(user);
    const [header, payload, signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload!, 'base64url').toString()), role: 'owner', sub: '1' })).toString('base64url');
    expect(await verifySession(`${header}.${forged}.${signature}`)).toBeNull();
  });

  it('rejects a token signed with another secret', async () => {
    const other = new TextEncoder().encode('a-completely-different-secret-of-32-chars');
    const token = await new SignJWT({ role: 'owner', name: 'X' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setIssuer('silaibook')
      .setExpirationTime('1h')
      .sign(other);
    expect(await verifySession(token)).toBeNull();
  });

  it('rejects an expired token', async () => {
    const token = await new SignJWT({ role: 'owner', name: 'X' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setIssuer('silaibook')
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(key);
    expect(await verifySession(token)).toBeNull();
  });

  it('rejects a token from another issuer or with an unknown role', async () => {
    const base = () => new SignJWT({ role: 'owner', name: 'X' }).setProtectedHeader({ alg: 'HS256' }).setSubject('1').setExpirationTime('1h');
    expect(await verifySession(await base().setIssuer('someone-else').sign(key))).toBeNull();
    const badRole = await new SignJWT({ role: 'admin', name: 'X' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setIssuer('silaibook')
      .setExpirationTime('1h')
      .sign(key);
    expect(await verifySession(badRole)).toBeNull();
  });

  it('cookie max-age follows JWT_EXPIRES_IN', () => {
    expect(sessionMaxAgeSeconds()).toBe(3600); // vitest.config sets 1h
  });
});
