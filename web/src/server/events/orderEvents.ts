// EventEmitter: audit log, SMS outbox, karigar payouts [C]
//
// The workflow service announces what happened; the listeners below react.
// The workflow doesn't need to know who is listening.
//
//   order.statusChanged   every status change          -> line in audit.log
//   order.ready           the last piece became ready
//   order.delivered       the order was handed over
//
// Events are emitted after COMMIT, so a listener never reacts to a change that
// was rolled back.

import 'server-only';
import { EventEmitter } from 'node:events';
import { logAudit } from '@/server/logger';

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
