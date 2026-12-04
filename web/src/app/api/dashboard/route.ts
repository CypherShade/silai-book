// GET /api/dashboard [A]
//
// Owner. 200 { counts, dueToday, overdue, readyNotCollected, load, today }
// The owner home page reads the same data through the service directly;
// this endpoint is for clients that need JSON (Postman, a future mobile app).

import { withHandler } from '@/server/http/handler';
import { getDashboard } from '@/server/services/dashboard';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async () => {
  return Response.json(await getDashboard());
});
