// POST / GET /api/orders/:id/payments [B]
//
// POST  Owner. { amount, method?: 'cash' | 'bank_transfer' | 'jazzcash' | 'easypaisa',
//                kind?: 'advance' | 'balance' | 'other', note? }
//       method defaults to cash, kind to balance.
//       201 { payment, summary }        saved; summary = { orderId, orderNo, status, total, paid, balance }
//       400 validation or bad id | 404 ORDER_NOT_FOUND
//       422 OVERPAYMENT (details: total, paid, balance, requested) | NOTHING_DUE | ORDER_CANCELLED
// GET   Owner: any order. Customer: their own (403 otherwise). Karigar: 403.
//       200 { payments: Payment[], summary }   oldest first
//       400 bad id | 404 ORDER_NOT_FOUND

import { withHandler } from '@/server/http/handler';
import { orderIdSchema, recordPaymentSchema } from '@/lib/validators/order';
import { getOrderPayments, recordPayment } from '@/server/services/payments';
import { logAudit } from '@/server/logger';

export const runtime = 'nodejs';

export const POST = withHandler(
  { roles: ['owner'], schema: recordPaymentSchema },
  async ({ params, body, user, requestId }) => {
    const orderId = orderIdSchema.parse(params.id);
    const { payment, summary } = await recordPayment(orderId, body, user);
    logAudit('payment.recorded', {
      userId: user.id,
      requestId,
      orderId,
      orderNo: summary.orderNo,
      paymentId: payment.id,
      amount: payment.amount,
      method: payment.method,
      kind: payment.kind,
      balance: summary.balance,
    });
    return Response.json({ payment, summary }, { status: 201 });
  },
);

export const GET = withHandler({ roles: ['owner', 'customer'] }, async ({ params, user }) => {
  const orderId = orderIdSchema.parse(params.id);
  const result = await getOrderPayments(orderId, user);
  return Response.json(result);
});
