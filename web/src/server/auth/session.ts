// Read session from httpOnly cookie [A]
//
// Server Components:   const user = await requireSession(['owner']);   // redirects if not allowed
// Route Handlers:      use withHandler({ roles: [...] }) instead; it calls getSession().
// Login / logout:      setSessionCookie(token) / clearSessionCookie()

import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { env } from '@/server/env';
import { SESSION_COOKIE, sessionMaxAgeSeconds, verifySession } from '@/server/auth/jwt';
import { ROLE_HOME, type Role, type SessionUser } from '@/lib/validators/auth';

/** The logged-in user, or null. Works in Server Components, Route Handlers and Server Actions. */
export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

/**
 * For Server Components and layouts: returns the user, or redirects to
 * /login (no session) or the user's own home (wrong role).
 * middleware.ts already does this for page areas; this is the second check.
 */
export async function requireSession(roles?: readonly Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect('/login');
  if (roles && !roles.includes(user.role)) redirect(ROLE_HOME[user.role]);
  return user;
}

function cookieOptions() {
  return {
    httpOnly: true, // JavaScript in the page can't read it, so XSS can't steal it
    sameSite: 'lax' as const, // not sent on cross-site POSTs (CSRF), still sent when following a link
    // Secure whenever the app is served over HTTPS; plain http://localhost keeps working.
    secure: env().APP_ORIGIN.startsWith('https://'),
    path: '/',
  };
}

/** Only callable from Route Handlers and Server Actions (Next.js rule for setting cookies). */
export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: sessionMaxAgeSeconds() });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', { ...cookieOptions(), maxAge: 0 });
}
