// Due-date picker showing remaining capacity per day (Client Component) [B]
//
//   <CapacityCalendar today="2026-12-19" initial={capacity} value={dueDate}
//                     onChange={setDueDate} piecesNeeded={3} refreshKey={n} />
//
// A month grid. Each day shows how many pieces the shop can still take for
// that due date (GET /api/capacity). Past days, closed days and days without
// room for this order's pieces can't be picked. Changing month, or bumping
// refreshKey (e.g. after a 409 DAY_FULL), fetches fresh numbers.

'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { api, errorMessage } from '@/lib/apiClient';
import { formatDate } from '@/lib/format';
import { addDays, monthRange, type CapacityRange, type DayCapacity } from '@/lib/validators/order';

interface Props {
  today: string;
  /** Capacity for the month of `today`, loaded by the page on the server. */
  initial: CapacityRange;
  value: string;
  onChange: (date: string) => void;
  piecesNeeded: number;
  refreshKey?: number;
  error?: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

function monthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Monday-first column of a date (0..6). */
function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

type DayState = 'past' | 'closed' | 'full' | 'short' | 'tight' | 'open';

function dayState(day: DayCapacity, piecesNeeded: number): DayState {
  if (day.past) return 'past';
  if (day.closed) return 'closed';
  if (day.remaining === 0) return 'full';
  if (day.remaining < piecesNeeded) return 'short';
  if (day.remaining <= Math.max(2, Math.ceil(day.capacity * 0.25))) return 'tight';
  return 'open';
}

const STATE_CLASSES: Record<DayState, string> = {
  past: 'text-gray-300',
  closed: 'bg-gray-100 text-gray-600',
  full: 'bg-red-50 text-red-700',
  short: 'bg-red-50 text-red-700',
  tight: 'bg-tape-100 text-tape-900 hover:bg-tape-200',
  open: 'bg-thread-50 text-thread-900 hover:bg-thread-100',
};

function dayLabel(day: DayCapacity, state: DayState): string {
  if (state === 'past') return '';
  if (state === 'closed') return 'Closed';
  if (state === 'full') return 'Full';
  return `${day.remaining} left`;
}

export default function CapacityCalendar({ today, initial, value, onChange, piecesNeeded, refreshKey = 0, error }: Props) {
  const firstMonth = today.slice(0, 7);
  const [month, setMonth] = useState(firstMonth);
  const [days, setDays] = useState<DayCapacity[]>(initial.days);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState(`${firstMonth}:0`);

  useEffect(() => {
    const key = `${month}:${refreshKey}`;
    if (key === loadedKey) return;
    const controller = new AbortController();
    const { from, to } = monthRange(month);
    setLoading(true);
    setLoadError(null);
    api
      .get<CapacityRange>(`/capacity?from=${from}&to=${to}`, { signal: controller.signal })
      .then((r) => {
        setDays(r.days);
        setLoadedKey(key);
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== 'AbortError') setLoadError(errorMessage(err));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [month, refreshKey, loadedKey]);

  const leadingBlanks = days[0] ? weekdayIndex(days[0].date) : 0;
  const selected = useMemo(() => days.find((d) => d.date === value), [days, value]);
  const lastMonth = addDays(today, 365).slice(0, 7);

  return (
    <div className="space-y-2" aria-busy={loading || undefined}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth((m) => shiftMonth(m, -1))}
          disabled={month <= firstMonth || loading}
          className="flex size-11 items-center justify-center rounded-xl text-brand-700 hover:bg-brand-50 disabled:text-gray-300"
          aria-label="Previous month"
        >
          <Icon name="left" />
        </button>
        <p className="font-display text-lg font-semibold text-gray-900" aria-live="polite">
          {monthTitle(month)}
          {loading && <span className="ml-2 text-xs font-normal text-gray-600">loading…</span>}
        </p>
        <button
          type="button"
          onClick={() => setMonth((m) => shiftMonth(m, 1))}
          disabled={month >= lastMonth || loading}
          className="flex size-11 items-center justify-center rounded-xl text-brand-700 hover:bg-brand-50 disabled:text-gray-300"
          aria-label="Next month"
        >
          <Icon name="right" />
        </button>
      </div>

      <div role="grid" aria-label={`Due dates in ${monthTitle(month)}`} className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => (
          <div key={w} role="columnheader" className="py-1 text-xs font-medium text-gray-600">
            {w}
          </div>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`blank-${i}`} aria-hidden="true" />
        ))}
        {days.map((day) => {
          const state = dayState(day, piecesNeeded);
          const disabled = state === 'past' || state === 'closed' || state === 'full' || state === 'short';
          const isSelected = day.date === value;
          const label = dayLabel(day, state);
          return (
            <button
              key={day.date}
              type="button"
              role="gridcell"
              data-date={day.date}
              data-state={state}
              disabled={disabled}
              aria-selected={isSelected}
              aria-label={`${day.date}: ${
                state === 'past' ? 'past' : state === 'closed' ? `closed${day.closedReason ? `, ${day.closedReason}` : ''}` : `${day.remaining} of ${day.capacity} pieces left`
              }`}
              title={day.closed && day.closedReason ? day.closedReason : undefined}
              onClick={() => onChange(day.date)}
              className={[
                'flex h-14 min-w-0 flex-col items-center justify-center rounded-xl text-sm transition-colors disabled:cursor-not-allowed',
                STATE_CLASSES[state],
                isSelected ? 'bg-brand-700! text-white!' : '',
                day.date === today ? 'font-semibold' : '',
              ].join(' ')}
            >
              <span className="tabular-nums">{Number(day.date.slice(8))}</span>
              {label && <span className="text-[11px] leading-tight">{label}</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-gray-600">
        <span><span className="mr-1 inline-block size-2 rounded-full bg-thread-400" />Room</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-tape-400" />Nearly full</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-red-500" />Full or not enough for {piecesNeeded} {piecesNeeded === 1 ? 'piece' : 'pieces'}</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-gray-400" />Closed</span>
      </div>

      {selected && (
        <p className="text-sm text-gray-700">
          Due <strong>{formatDate(selected.date)}</strong>: {selected.remaining} of {selected.capacity} pieces left before this order.
        </p>
      )}
      {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
