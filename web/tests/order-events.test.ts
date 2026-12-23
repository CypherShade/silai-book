// Order events [C]: which listener runs on which event, and what it writes
//
// Uses the real emitter, listeners and services. Only the database is faked.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  calls: [] as { sql: string; params: unknown[] }[],
  fail: false,
}));

vi.mock('@/server/db', () => ({
  SQL_TODAY: 'CURRENT_DATE',
  db: {
    query: async (sql: string, params: unknown[]) => {
      state.calls.push({ sql, params });
      if (state.fail) throw new Error('database is down');
      return { rows: [{ id: 1 }], rowCount: 2 };
    },
  },
}));
vi.mock('@/server/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logAudit: vi.fn(),
}));

import { orderEvents } from '@/server/events/orderEvents';
import { logAudit, logger } from '@/server/logger';

const event = { orderId: 55, orderNo: 'SB-1042', userId: 1, requestId: 'r1' };

beforeEach(() => {
  vi.clearAllMocks();
  state.calls = [];
  state.fail = false;
});

describe('order events', () => {
  it('order.statusChanged writes the audit log and touches no table', () => {
    const change = { ...event, itemId: 7, from: 'booked', to: 'cutting' };
    orderEvents.emit('order.statusChanged', change);
    expect(logAudit).toHaveBeenCalledWith('order.statusChanged', change);
    expect(state.calls).toEqual([]);
  });

  it('order.ready queues one SMS and logs it', async () => {
    orderEvents.emit('order.ready', event);
    await vi.waitFor(() => expect(logger.info).toHaveBeenCalledWith('sms queued', { smsId: 1, orderId: 55 }));
    expect(state.calls).toHaveLength(1);
    expect(state.calls[0]!.sql).toContain('INSERT INTO sms_outbox');
    expect(state.calls[0]!.params).toEqual([55]);
  });

  it('order.delivered records the payouts, and can never pay a piece twice', async () => {
    orderEvents.emit('order.delivered', event);
    await vi.waitFor(() =>
      expect(logger.info).toHaveBeenCalledWith('payouts recorded', { orderId: 55, orderNo: 'SB-1042', payouts: 2 }),
    );
    expect(state.calls).toHaveLength(1);
    expect(state.calls[0]!.sql).toContain('INSERT INTO karigar_payouts');
    expect(state.calls[0]!.sql).toContain('ON CONFLICT (order_item_id) DO NOTHING');
  });

  it('a failing listener is logged and does not throw', async () => {
    state.fail = true;
    expect(() => orderEvents.emit('order.delivered', event)).not.toThrow();
    await vi.waitFor(() =>
      expect(logger.error).toHaveBeenCalledWith(
        'order event listener failed',
        expect.objectContaining({ event: 'order.delivered', orderId: 55 }),
      ),
    );
  });
});
