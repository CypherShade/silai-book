// Order state machine [C]: every valid move, every other move refused, and the derived order status

import { describe, expect, it } from 'vitest';
import {
  checkMove,
  deriveOrderStatus,
  ITEM_MOVES,
  nextItemStatuses,
  ORDER_MOVES,
  type OrderStatus,
} from '@/server/workflow/stateMachine';
import { ORDER_STATUSES } from '@/lib/validators/order';

/** Written out again on purpose: a wrong edit to the table must fail here. */
const VALID_ITEM_MOVES = [
  'booked>cutting',
  'cutting>stitching',
  'stitching>ready',
  'ready>alteration_requested',
  'alteration_requested>stitching',
];
const VALID_ORDER_MOVES = ['ready>delivered', 'booked>cancelled'];

const ALL_PAIRS = ORDER_STATUSES.flatMap((from) => ORDER_STATUSES.map((to) => [from, to] as const));

describe('item moves', () => {
  it.each(ALL_PAIRS)('%s -> %s for the owner', (from, to) => {
    const expected = VALID_ITEM_MOVES.includes(`${from}>${to}`) ? 'ok' : 'invalid';
    expect(checkMove(ITEM_MOVES, from, to, 'owner')).toBe(expected);
  });

  it('a karigar makes every move except sending a piece back', () => {
    expect(checkMove(ITEM_MOVES, 'stitching', 'ready', 'karigar')).toBe('ok');
    expect(checkMove(ITEM_MOVES, 'alteration_requested', 'stitching', 'karigar')).toBe('ok');
    expect(checkMove(ITEM_MOVES, 'ready', 'alteration_requested', 'karigar')).toBe('forbidden');
    expect(checkMove(ITEM_MOVES, 'booked', 'ready', 'karigar')).toBe('invalid');
  });
});

describe('order moves', () => {
  it.each(ALL_PAIRS)('%s -> %s for the owner', (from, to) => {
    const expected = VALID_ORDER_MOVES.includes(`${from}>${to}`) ? 'ok' : 'invalid';
    expect(checkMove(ORDER_MOVES, from, to, 'owner')).toBe(expected);
  });

  it('a customer may cancel but not deliver', () => {
    expect(checkMove(ORDER_MOVES, 'booked', 'cancelled', 'customer')).toBe('ok');
    expect(checkMove(ORDER_MOVES, 'ready', 'delivered', 'customer')).toBe('forbidden');
  });
});

describe('nextItemStatuses', () => {
  it('lists only the moves this role can make', () => {
    expect(nextItemStatuses('ready', 'owner')).toEqual(['alteration_requested']);
    expect(nextItemStatuses('ready', 'karigar')).toEqual([]);
    expect(nextItemStatuses('booked', 'karigar')).toEqual(['cutting']);
    expect(nextItemStatuses('delivered', 'owner')).toEqual([]);
  });
});

describe('deriveOrderStatus', () => {
  it.each<[OrderStatus[], OrderStatus]>([
    [['booked', 'booked'], 'booked'],
    [['booked', 'cutting'], 'cutting'],
    [['cutting', 'stitching'], 'stitching'],
    [['booked', 'ready'], 'stitching'],
    [['stitching', 'ready'], 'stitching'],
    [['ready', 'ready'], 'ready'],
    [['ready', 'alteration_requested'], 'alteration_requested'],
  ])('%j -> %s', (items, expected) => {
    expect(deriveOrderStatus(items)).toBe(expected);
  });
});
