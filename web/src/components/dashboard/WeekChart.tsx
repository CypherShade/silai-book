// Pieces the shop can still take on each of the next days
//
//   <WeekChart days={d.load} today={d.today} />
//
// Plain HTML, drawn on the server. Every day says its number in words, and a
// full or closed day says so, so nothing depends on colour.

import type { DayLoad } from '@/server/services/dashboard';

/** '2026-12-26' -> 'Sat' */
function weekday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
}

const DAY = 'flex min-h-36 flex-col items-center rounded-2xl px-1 py-3 text-center';

export default function WeekChart({ days, today }: { days: DayLoad[]; today: string }) {
  return (
    <ul className="grid flex-1 grid-cols-4 gap-2 sm:grid-cols-7">
      {days.map((d) => {
        const name = <p className="text-sm font-semibold text-gray-900">{d.date === today ? 'Today' : weekday(d.date)}</p>;
        if (d.closed) {
          return (
            <li
              key={d.date}
              title={d.closedReason ? `Closed: ${d.closedReason}` : undefined}
              className={`${DAY} bg-[repeating-linear-gradient(135deg,var(--color-gray-100)_0_6px,transparent_6px_12px)]`}
            >
              {name}
              <p className="my-auto text-sm font-semibold text-gray-700">Closed</p>
            </li>
          );
        }
        const free = Math.max(0, d.capacity - d.booked);
        const used = d.capacity > 0 ? Math.min(100, (d.booked / d.capacity) * 100) : 0;
        return (
          <li key={d.date} className={`${DAY} ${free === 0 ? 'bg-blush text-red-900' : 'bg-thread-50 text-thread-800'}`}>
            {name}
            <div className="my-auto">
              <p className="font-display text-3xl">{free === 0 ? 'Full' : free}</p>
              {free > 0 && <p className="text-xs">free</p>}
            </div>
            <div aria-hidden="true" className={`h-1.5 w-4/5 overflow-hidden rounded-full ${free === 0 ? 'bg-white' : 'bg-thread-100'}`}>
              <div className="h-full bg-tape-400" style={{ width: `${used}%` }} />
            </div>
            <p className="mt-1 text-xs">{d.booked} booked</p>
          </li>
        );
      })}
    </ul>
  );
}
