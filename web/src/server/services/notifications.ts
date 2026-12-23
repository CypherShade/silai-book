// notifications service [C]
//
// Queues the "ready" SMS in the sms_outbox table. This is a simulated SMS:
// the row and the log line are the whole message. A real gateway would read
// the pending rows, send them, and mark them as sent.

import 'server-only';
import { db } from '@/server/db';
import { logger } from '@/server/logger';

/**
 * One message to the order's customer. Called by the order.ready listener, so
 * an order that comes back from alteration gets a new message.
 * One INSERT ... SELECT: the phone, order number and shop name are read and
 * the row is written in a single statement.
 */
export async function queueReadySms(orderId: number): Promise<void> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO sms_outbox (order_id, phone, body)
     SELECT o.id, u.phone, 'Your order ' || o.order_no || ' is ready for pickup at ' || s.name || '.'
       FROM orders o
       JOIN users u ON u.id = o.customer_id
       JOIN shop s ON s.id = 1
      WHERE o.id = $1
     RETURNING id`,
    [orderId],
  );
  // The phone number stays out of the log.
  if (rows[0]) logger.info('sms queued', { smsId: rows[0].id, orderId });
  else logger.warn('sms not queued: order or shop not found', { orderId });
}
