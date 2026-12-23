// EventEmitter: audit log, SMS outbox, karigar payouts [C]
//
// The workflow service announces what happened; the listeners below react.
// The workflow doesn't need to know who is listening.
//
//   order.statusChanged   every status change          -> line in audit.log
//   order.ready           the last piece became ready  -> SMS in sms_outbox + line in app.log
//   order.delivered       the order was handed over    -> karigar_payouts rows
//
// Events are emitted after COMMIT, so a listener never reacts to a change that
// was rolled back. emit() doesn't wait for the SMS and payout queries: the
// request is already answered, and an error in one of them is logged with the
// order id instead of failing a status change that is already saved.

import 'server-only';
import { EventEmitter } from 'node:events';
import { logAudit, logger } from '@/server/logger';
import { recordPayouts } from '@/server/services/karigars';
import { queueReadySms } from '@/server/services/notifications';

/** Which order, and who caused the event. */
export interface OrderEvent {
  orderId: number;
  orderNo: string;
  userId: number;
  requestId: string;
}

export interface StatusChangedEvent extends OrderEvent {
  /** Null when the whole order changed. */
  itemId: number | null;
  from: string;
  to: string;
}

interface OrderEventMap {
  'order.statusChanged': [StatusChangedEvent];
  'order.ready': [OrderEvent];
  'order.delivered': [OrderEvent];
}

// One shared emitter, kept on globalThis: Next.js reloads modules in
// development, and a second emitter would have no listeners.
const globalForEvents = globalThis as unknown as { sbOrderEvents?: EventEmitter<OrderEventMap> };
export const orderEvents = (globalForEvents.sbOrderEvents ??= new EventEmitter<OrderEventMap>());

// Start clean on every (re)load, or each hot reload would add the listeners again.
orderEvents.removeAllListeners();

orderEvents.on('order.statusChanged', (e) => logAudit('order.statusChanged', { ...e }));

orderEvents.on('order.ready', (e) => inBackground('order.ready', e, () => queueReadySms(e.orderId)));

orderEvents.on('order.delivered', (e) =>
  inBackground('order.delivered', e, async () => {
    const payouts = await recordPayouts(e.orderId);
    logger.info('payouts recorded', { orderId: e.orderId, orderNo: e.orderNo, payouts });
  }),
);

/** Runs a listener's query without anyone waiting for it. An uncaught error here would crash the server. */
function inBackground(event: string, e: OrderEvent, work: () => Promise<unknown>): void {
  work().catch((error: unknown) => {
    logger.error('order event listener failed', { event, orderId: e.orderId, requestId: e.requestId, error });
  });
}
