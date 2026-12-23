// GET / POST /api/karigars [C]
//
// Owner only.
// GET                            200 { karigars: Karigar[] }   active first, then A-Z
// POST { name, phone, password } 201 { karigar } + Location
//                                400 validation | 409 PHONE_TAKEN

import { withHandler } from '@/server/http/handler';
import { createKarigarSchema } from '@/lib/validators/karigar';
import { createKarigar, listKarigars } from '@/server/services/karigars';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const GET = withHandler({ roles: ['owner'] }, async () => {
  return Response.json({ karigars: await listKarigars() });
});

export const POST = withHandler(
  { roles: ['owner'], schema: createKarigarSchema },
  async ({ body, user, requestId }) => {
    const karigar = await createKarigar(body);
    logAudit('karigar.created', { userId: user.id, requestId, karigarId: karigar.id });
    return Response.json({ karigar }, { status: 201, headers: { Location: `/api/karigars/${karigar.id}` } });
  },
);
