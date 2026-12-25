// Which group of the board an order belongs to [C]

import { describe, expect, it } from 'vitest';
import { groupOrders, orderGroup } from '@/lib/orderGroups';

const TODAY = '2026-12-25';
const group = (status: string, dueDate: string) => orderGroup({ status, dueDate }, TODAY);

describe('orderGroup', () => {
  it('goes by the due date while there is work to do', () => {
    expect(group('booked', '2026-12-24')).toBe('late');
    expect(group('alteration_requested', '2026-12-01')).toBe('late');
    expect(group('cutting', '2026-12-25')).toBe('today');
    expect(group('stitching', '2026-12-26')).toBe('week');
    expect(group('stitching', '2027-01-01')).toBe('week');
    expect(group('booked', '2027-01-02')).toBe('later');
  });

  it('never calls a ready or finished order late', () => {
    expect(group('ready', '2026-12-01')).toBe('pickup');
    expect(group('ready', '2026-12-27')).toBe('week');
    expect(group('delivered', '2026-12-01')).toBe('finished');
    expect(group('cancelled', '2027-02-01')).toBe('finished');
  });
});

describe('groupOrders', () => {
  it('keeps every order once, the earliest due date first', () => {
    const orders = [
      { id: 1, status: 'booked', dueDate: '2026-12-20' },
      { id: 2, status: 'cutting', dueDate: '2026-12-02' },
      { id: 3, status: 'delivered', dueDate: '2026-11-01' },
      { id: 4, status: 'delivered', dueDate: '2026-12-01' },
      { id: 5, status: 'ready', dueDate: '2026-12-25' },
    ];
    const groups = groupOrders(orders, TODAY);
    expect(groups.late.map((o) => o.id)).toEqual([2, 1]);
    expect(groups.finished.map((o) => o.id)).toEqual([4, 3]);
    expect(groups.today.map((o) => o.id)).toEqual([5]);
    expect(Object.values(groups).flat()).toHaveLength(orders.length);
  });
});
