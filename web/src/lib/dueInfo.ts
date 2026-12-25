// How urgent a due date is, in words a karigar can read at a glance [C]
//
//   dueInfo('2026-12-16', '2026-12-25') -> { tone: 'late', title: '9 days late', detail: 'Was due 16 Dec' }

import { formatDate } from '@/lib/format';
import { daysBetween } from '@/lib/validators/order';

export interface DueInfo {
  tone: 'late' | 'today' | 'later';
  title: string;
  detail: string;
}

/** '16 Dec', or '16 Dec 2027' when it is not this year. */
export function shortDate(date: string, today: string): string {
  const full = formatDate(date).replace(/^\w+, /, '');
  return date.slice(0, 4) === today.slice(0, 4) ? full.replace(/ \d{4}$/, '') : full;
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function dueInfo(date: string, today: string): DueInfo {
  const day = shortDate(date, today);
  const left = daysBetween(today, date);
  if (left < 0) return { tone: 'late', title: `${days(-left)} late`, detail: `Was due ${day}` };
  if (left === 0) return { tone: 'today', title: 'Due today', detail: day };
  return { tone: 'later', title: `Due ${day}`, detail: `${days(left)} left` };
}
