// Role guard for /owner, /karigar, /customer + Origin check on state-changing /api requests [A]
//
// Runs before every matched request:
//   /api/**              state-changing methods must come from APP_ORIGIN (CSRF guard).
//                        Auth and roles for the API are checked in withHandler().
//   /owner, /karigar,    must be logged in with the matching role, otherwise redirect
//   /customer/**         to /login (no session) or the user's own home (wrong role).
//   /login, /register    already logged in -> redirect to the user's home.
//
// Every request gets an x-request-id header (request and response) so logs and
// error bodies can be matched up.
//
// The session cookie name and JWT claims must match src/server/auth/jwt.ts.

import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const SESSION_COOKIE = 'sb_session';

type Role = 'owner' | 'karigar' | 'customer';

const ROLE_HOME: Record<Role, string> = {
  owner: '/owner',
  karigar: '/karigar/pieces',
  customer: '/customer/orders',
};

/** First path segment -> role allowed in that area. */
const AREA_ROLE: Record<string, Role> = {
  owner: 'owner',
  karigar: 'karigar',
  customer: 'customer',
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isRole(value: unknown): value is Role {
  return value === 'owner' || value === 'karigar' || value === 'customer';
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

let secretKey: Uint8Array | null = null;

function getSecretKey(): Uint8Array | null {
  if (secretKey) return secretKey;
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    console.error('[middleware] JWT_SECRET is missing or shorter than 32 characters; treating everyone as logged out.');
    return null;
  }
  secretKey = new TextEncoder().encode(secret);
  return secretKey;
}

/** Returns the role from a valid session cookie, or null. Never throws. */
async function readSession(req: NextRequest): Promise<{ role: Role } | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const key = getSecretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    return isRole(payload.role) ? { role: payload.role } : null;
  } catch {
    // Expired, tampered with, or signed with an old secret.
    return null;
  }
}

// ---------------------------------------------------------------------------
// Origin check
// ---------------------------------------------------------------------------

/**
 * Browsers send Origin on every cross-origin request and on same-origin POST,
 * PUT, PATCH and DELETE. A request without Origin is not a browser page making
 * a cross-site call (it's curl, Postman or a server), so it can't be CSRF; we
 * still reject it if the browser's Sec-Fetch-Site says it came from another site.
 */
function isAllowedOrigin(req: NextRequest): boolean {
  const allowed = process.env.APP_ORIGIN?.replace(/\/+$/, '');
  if (!allowed) return false; // fail closed: APP_ORIGIN must be configured

  const origin = req.headers.get('origin');
  if (origin !== null) return origin === allowed;

  const site = req.headers.get('sec-fetch-site');
  return site === null || site === 'same-origin' || site === 'none';
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

function withRequestId(req: NextRequest, requestId: string): NextResponse {
  const headers = new Headers(req.headers);
  headers.set('x-request-id', requestId);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('x-request-id', requestId);
  return res;
}

function redirect(req: NextRequest, pathname: string, requestId: string, params?: Record<string, string>): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
  const res = NextResponse.redirect(url);
  res.headers.set('x-request-id', requestId);
  return res;
}

export async function middleware(req: NextRequest): Promise<NextResponse> {
  // Always our own id: a client-supplied one could inject text into the logs.
  const requestId = crypto.randomUUID().slice(0, 8);
  const { pathname } = req.nextUrl;
  const firstSegment = pathname.split('/')[1] ?? '';

  // --- REST API: origin check only --------------------------------------
  if (firstSegment === 'api') {
    if (!SAFE_METHODS.has(req.method) && !isAllowedOrigin(req)) {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed', requestId } },
        { status: 403, headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } },
      );
    }
    return withRequestId(req, requestId);
  }

  const session = await readSession(req);

  // --- Login / register: skip them when already logged in ----------------
  if (pathname === '/login' || pathname === '/register') {
    return session ? redirect(req, ROLE_HOME[session.role], requestId) : withRequestId(req, requestId);
  }

  // --- Role areas ---------------------------------------------------------
  const areaRole = AREA_ROLE[firstSegment];
  if (areaRole) {
    if (!session) {
      const res = redirect(req, '/login', requestId, { next: pathname + req.nextUrl.search });
      // Clear a cookie that exists but no longer verifies.
      if (req.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
      return res;
    }
    if (session.role !== areaRole) {
      return redirect(req, ROLE_HOME[session.role], requestId);
    }
  }

  return withRequestId(req, requestId);
}

export const config = {
  // Node.js runtime: same crypto and env handling as the Route Handlers.
  runtime: 'nodejs',
  matcher: ['/api/:path*', '/owner/:path*', '/karigar/:path*', '/customer/:path*', '/login', '/register'],
};
