// In-memory rate limiter [A]
//
// Fixed window per key: at most `limit` hits per `windowMs`. Lives in this
// process's memory, which is why the app runs as one long-lived container and
// not as serverless functions (see README: "Why not Vercel?").

import 'server-only';
import { env } from '@/server/env';

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForLimits = globalThis as unknown as { sbRateLimits?: Map<string, Bucket>; sbRateSweep?: NodeJS.Timeout };
const buckets = (globalForLimits.sbRateLimits ??= new Map<string, Bucket>());

// Drop expired buckets once a minute so the map can't grow forever.
globalForLimits.sbRateSweep ??= setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 60_000).unref();

/** Counts one hit for `key` and says whether it is allowed. */
export function hit(key: string, { limit, windowMs }: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

/**
 * Best guess at the client IP.
 *
 * Next.js fills x-forwarded-for with the socket address only when the header
 * is missing, so a client can put its own value in. Behind Render/Railway
 * (TRUST_PROXY=true) the proxy appends an address as the last entry.
 *
 * On Render that last entry can be one of its own proxies, which would put every
 * visitor under one limit. CLIENT_IP_HEADER names the header its edge fills with
 * the visitor's address (cf-connecting-ip); the last entry is the fallback.
 * Because the IP can be faked, sensitive limits (login) also limit per account.
 */
export function clientIp(req: Request): string {
  const { TRUST_PROXY, CLIENT_IP_HEADER } = env();
  if (TRUST_PROXY && CLIENT_IP_HEADER) {
    const real = req.headers.get(CLIENT_IP_HEADER)?.trim();
    if (real) return real;
  }
  const forwarded = req.headers.get('x-forwarded-for');
  if (!forwarded) return 'unknown';
  const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean);
  const ip = TRUST_PROXY ? parts[parts.length - 1] : parts[0];
  return ip || 'unknown';
}

/** Test helper: forget every bucket. */
export function resetRateLimits(): void {
  buckets.clear();
}
