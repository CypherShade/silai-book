// GET /api/health [A]
//
//   GET /api/health        liveness: is the app up? No database call, so the
//                          Docker health check (every 30 s) doesn't keep Neon
//                          awake and use up free compute hours.
//   GET /api/health?db=1   also runs SELECT 1 (use after deploying)
//
// 200 { status: 'ok', ... } | 503 { status: 'error', db: 'error' }

import { withHandler } from '@/server/http/handler';
import { db } from '@/server/db';
import { logger } from '@/server/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withHandler({ rateLimit: false }, async ({ req, requestId }) => {
  const base = { status: 'ok', uptime: Math.round(process.uptime()), time: new Date().toISOString() };
  if (req.nextUrl.searchParams.get('db') !== '1') return Response.json(base);

  try {
    await db.query('SELECT 1');
    return Response.json({ ...base, db: 'ok' });
  } catch (err) {
    logger.error('health check: database unreachable', { requestId, error: err });
    return Response.json({ ...base, status: 'error', db: 'error' }, { status: 503 });
  }
});
