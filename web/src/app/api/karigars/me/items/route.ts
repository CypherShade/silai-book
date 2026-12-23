// GET /api/karigars/me/items [C]
//
// Karigar only: the pieces assigned to whoever is logged in.
//   200 { items: KarigarPiece[] }   soonest due first; no prices, no customer phone
// The id comes from the session cookie, so nobody can ask for someone else's list.

import { withHandler } from '@/server/http/handler';
import { listKarigarPieces } from '@/server/services/karigars';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['karigar'] }, async ({ user }) => {
  return Response.json({ items: await listKarigarPieces(user.id) });
});
