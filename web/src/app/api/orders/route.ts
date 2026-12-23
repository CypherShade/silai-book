// POST (Idempotency-Key) / GET /api/orders [B]
//
// POST  Owner. Header Idempotency-Key: <one random key per order, e.g. a UUID>
//       { customerId, dueDate: 'YYYY-MM-DD', items: [{ garmentCode, profileId?, price, fabricNote? }],
//         advance?: { amount, method }, notes? }
//       201 { order } + Location            booked: capacity taken, items, history and advance saved
//       200 { order } + Idempotent-Replayed: true
//                                           the same key again (a retry): nothing new is booked
//       400 validation or missing/bad Idempotency-Key | 404 customer
//       409 DAY_FULL (details: date, capacity, booked, remaining, requested) | DAY_CLOSED
//       422 IDEMPOTENCY_KEY_REUSED (key already used for a different order) | GARMENT_INACTIVE | CUSTOMER_INACTIVE
// GET   ?status=booked&due=2026-12-24&karigar=5&search=1008 (all optional)
//       search: part of an order number (SB-1008, sb1008, 1008) or of the customer's phone
//       Owner: every order. Customer: only their own. Karigar: 403 (they use /api/karigars/me/items).
//       200 { orders: OrderListItem[] }  soonest due first, max 100
//           pieces = how many, items = the pieces: { id, garmentCode, garmentName, status, fabricNote, karigar }
//       400 bad filter

import { withHandler } from '@/server/http/handler';
import { AppError } from '@/server/http/AppError';
import { createOrderSchema, idempotencyKeySchema, orderListQuerySchema } from '@/lib/validators/order';
import { createOrder, listOrders } from '@/server/services/booking';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler(
  { roles: ['owner'], schema: createOrderSchema },
  async ({ req, body, user, requestId }) => {
    const parsedKey = idempotencyKeySchema.safeParse(req.headers.get('idempotency-key') ?? undefined);
    if (!parsedKey.success) {
      const message = parsedKey.error.issues[0]?.message ?? 'Invalid Idempotency-Key';
      throw AppError.badRequest(message, [{ path: 'Idempotency-Key', message }], 'IDEMPOTENCY_KEY_REQUIRED');
    }

    const { order, replayed } = await createOrder(body, user, parsedKey.data);
    const headers: Record<string, string> = { Location: `/api/orders/${order.id}` };

    if (replayed) {
      logAudit('order.replayed', { userId: user.id, requestId, orderId: order.id, orderNo: order.orderNo });
      return Response.json({ order }, { status: 200, headers: { ...headers, 'Idempotent-Replayed': 'true' } });
    }
    logAudit('order.booked', {
      userId: user.id,
      requestId,
      orderId: order.id,
      orderNo: order.orderNo,
      dueDate: order.dueDate,
      pieces: order.pieces,
      total: order.total,
      advance: order.advance?.amount ?? 0,
    });
    return Response.json({ order }, { status: 201, headers });
  },
);

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ req, user }) => {
  const sp = req.nextUrl.searchParams;
  const filters = orderListQuerySchema.parse({
    status: sp.get('status') ?? '',
    due: sp.get('due') ?? '',
    karigar: sp.get('karigar') ?? '',
    search: sp.get('search') ?? '',
  });
  const orders = await listOrders(filters, user);
  return Response.json({ orders });
});
