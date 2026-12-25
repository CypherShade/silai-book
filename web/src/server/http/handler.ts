// withHandler(): rate limit, auth + roles, Zod, error mapping [A]
//
// The project's Express-style middleware chain for Route Handlers:
//
//   export const runtime = 'nodejs';
//
//   export const POST = withHandler(
//     { roles: ['owner'], schema: createCustomerSchema },
//     async ({ body, user, params, req, requestId }) => {
//       const customer = await createCustomer(body, user.id);
//       return Response.json(customer, { status: 201 });
//     },
//   );
//
// Order of steps:
//   1. rate limit         429  (every write route by default; pass `rateLimit` to tune)
//   2. session + roles    401 no/invalid session, 403 wrong role (only if `roles` is set)
//   3. route params       awaited and handed over as plain strings
//   4. body + schema      400 bad JSON or failed validation (only if `schema` is set)
//   5. your handler
//   6. errors             AppError -> its status; Zod -> 400; Postgres -> 409/400; anything else -> 500 (logged)
//   7. access log line + x-request-id response header
//
// Ownership checks ("is this the customer's own order?") belong in the
// handler or service, because they need the record: throw AppError.forbidden().

import 'server-only';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { AppError } from '@/server/http/AppError';
import { clientIp, hit, type RateLimitOptions } from '@/server/http/rateLimit';
import { getSession } from '@/server/auth/session';
import { logAccess, logger } from '@/server/logger';
import type { Role, SessionUser } from '@/lib/validators/auth';

/** Applied to POST/PUT/PATCH/DELETE when a route doesn't set its own limit. */
const DEFAULT_WRITE_LIMIT: RateLimitOptions & { key?: string } = { limit: 60, windowMs: 60_000 };
/** Request bodies larger than this are refused (photo uploads read the body themselves). */
const MAX_JSON_BYTES = 100_000;

export interface HandlerOptions {
  /** Who may call this route. Leave out for public routes. */
  roles?: readonly Role[];
  /** Zod schema for the JSON body. The parsed value arrives as `body`. */
  schema?: z.ZodType;
  /** Override the default limit, or `false` to switch it off. */
  rateLimit?: (RateLimitOptions & { key?: string }) | false;
}

export interface HandlerContext<O extends HandlerOptions> {
  req: NextRequest;
  /** Dynamic route segments, e.g. { id: '42' } for /api/orders/42. */
  params: Record<string, string>;
  /** Logged-in user. Guaranteed when `roles` is set, otherwise maybe null. */
  user: O extends { roles: readonly Role[] } ? SessionUser : SessionUser | null;
  /** Parsed body when `schema` is set. */
  body: O extends { schema: infer S extends z.ZodType } ? z.infer<S> : undefined;
  requestId: string;
  ip: string;
}

type RouteContext = { params: Promise<Record<string, string | string[] | undefined>> };

export function withHandler<const O extends HandlerOptions>(
  options: O,
  handler: (ctx: HandlerContext<O>) => Response | Promise<Response>,
) {
  return async function route(req: NextRequest, context: RouteContext): Promise<Response> {
    const started = Date.now();
    // Set by middleware.ts for every /api request.
    const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID().slice(0, 8);
    let ip = 'unknown';
    let user: SessionUser | null = null;
    let response: Response;

    try {
      ip = clientIp(req);

      // 1. Rate limit
      const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      const limit = options.rateLimit ?? (isWrite ? DEFAULT_WRITE_LIMIT : false);
      if (limit) {
        const key = `${limit.key ?? `${req.method}:${req.nextUrl.pathname}`}:${ip}`;
        const result = hit(key, limit);
        if (!result.allowed) throw AppError.tooManyRequests(result.retryAfterSec);
      }

      // 2. Session and roles
      user = await getSession();
      if (options.roles) {
        if (!user) throw AppError.unauthorized();
        if (!options.roles.includes(user.role)) throw AppError.forbidden();
      }

      // 3. Params (Next.js 15 passes them as a Promise)
      const rawParams = (await context?.params) ?? {};
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawParams)) {
        if (typeof v === 'string') params[k] = v;
        else if (Array.isArray(v)) params[k] = v.join('/');
      }

      // 4. Body
      let body: unknown = undefined;
      if (options.schema) body = options.schema.parse(await readJson(req));

      // 5. Handler
      response = await handler({ req, params, user, body, requestId, ip } as HandlerContext<O>);
    } catch (err) {
      response = errorResponse(err, requestId, { method: req.method, path: req.nextUrl.pathname });
    }

    try {
      response.headers.set('x-request-id', requestId);
    } catch {
      // Some responses (e.g. Response.redirect) have immutable headers.
    }
    logAccess({
      requestId,
      method: req.method,
      path: req.nextUrl.pathname,
      status: response.status,
      ms: Date.now() - started,
      userId: user?.id ?? null,
      ip,
    });
    return response;
  };
}

/** For stub routes that a teammate hasn't built yet. */
export function notImplemented(): Response {
  return errorResponse(AppError.notImplemented(), crypto.randomUUID().slice(0, 8));
}

async function readJson(req: Request): Promise<unknown> {
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > MAX_JSON_BYTES) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  const type = req.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) {
    throw AppError.badRequest('Send the body as JSON (Content-Type: application/json)', undefined, 'UNSUPPORTED_MEDIA_TYPE');
  }
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw AppError.badRequest('Request body is not valid JSON', undefined, 'INVALID_JSON');
  }
}

/** Postgres error codes we expect from constraints, mapped to client errors. */
const PG_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  '23505': { status: 409, code: 'DUPLICATE', message: 'This already exists' },
  '23503': { status: 409, code: 'REFERENCE_ERROR', message: 'A related record is missing or still in use' },
  '23514': { status: 409, code: 'CONSTRAINT_VIOLATION', message: 'This change breaks a data rule' },
  '23502': { status: 400, code: 'VALIDATION_ERROR', message: 'A required value is missing' },
  '22P02': { status: 400, code: 'VALIDATION_ERROR', message: 'A value has the wrong format' },
  '22003': { status: 400, code: 'VALIDATION_ERROR', message: 'A number is too large' },
  '22021': { status: 400, code: 'VALIDATION_ERROR', message: 'The text has a character that cannot be saved' },
  '22007': { status: 400, code: 'VALIDATION_ERROR', message: 'Invalid date' },
  '22008': { status: 400, code: 'VALIDATION_ERROR', message: 'Invalid date' },
  '40001': { status: 409, code: 'RETRY', message: 'Another change happened at the same time. Please try again.' },
  '40P01': { status: 409, code: 'RETRY', message: 'Another change happened at the same time. Please try again.' },
};

function isPgError(err: unknown): err is { code: string; constraint?: string } {
  return typeof err === 'object' && err !== null && typeof (err as { code?: unknown }).code === 'string' &&
    'severity' in err;
}

function json(status: number, code: string, message: string, requestId: string, details?: unknown, headers?: Record<string, string>) {
  return Response.json(
    { error: { code, message, requestId, ...(details === undefined ? {} : { details }) } },
    { status, headers: { 'Cache-Control': 'no-store', ...headers } },
  );
}

export function errorResponse(err: unknown, requestId: string, where: Record<string, unknown> = {}): Response {
  if (err instanceof AppError) {
    return json(err.status, err.code, err.message, requestId, err.details, err.headers);
  }
  if (err instanceof z.ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return json(400, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid input', requestId, details);
  }
  if (isPgError(err) && PG_ERRORS[err.code]) {
    const mapped = PG_ERRORS[err.code]!;
    logger.warn('db constraint error', { requestId, pgCode: err.code, constraint: err.constraint, ...where });
    // The constraint name tells the client which rule failed, without leaking SQL.
    return json(mapped.status, mapped.code, mapped.message, requestId, err.constraint ? { constraint: err.constraint } : undefined);
  }
  logger.error('unhandled error', { requestId, error: err, ...where });
  return json(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.', requestId);
}
