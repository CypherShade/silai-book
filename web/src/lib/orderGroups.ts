// Groups of the owner's board: what to do first [C]
//
//   orderGroup(order, '2026-12-25') -> 'late'
//
// Pure functions, no store and no request, so the rules are unit-tested.

import { daysBetween, type OrderListItem } from '@/lib/validators/order';

export type OrderGroup = 'late' | 'pickup' | 'today' | 'week' | 'later' | 'finished';

/** Top to bottom on the board. */
export const ORDER_GROUPS: readonly OrderGroup[] = ['late', 'pickup', 'today', 'week', 'later', 'finished'];

/** Late only while there is still work to do: a ready order past its date waits for the customer. */
export function orderGroup(order: Pick<OrderListItem, 'status' | 'dueDate'>, today: string): OrderGroup {
  if (order.status === 'delivered' || order.status === 'cancelled') return 'finished';
  const left = daysBetween(today, order.dueDate);
  if (left < 0) return order.status === 'ready' ? 'pickup' : 'late';
  if (left === 0) return 'today';
  return left <= 7 ? 'week' : 'later';
}

/** Every group with its orders, the earliest due date first. Finished orders: the latest first. */
export function groupOrders<T extends Pick<OrderListItem, 'id' | 'status' | 'dueDate'>>(orders: readonly T[], today: string): Record<OrderGroup, T[]> {
  const groups: Record<OrderGroup, T[]> = { late: [], pickup: [], today: [], week: [], later: [], finished: [] };
  for (const order of orders) groups[orderGroup(order, today)].push(order);
  for (const name of ORDER_GROUPS) {
    groups[name].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id);
  }
  groups.finished.reverse();
  return groups;
}
