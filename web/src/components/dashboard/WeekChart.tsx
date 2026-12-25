// Pieces booked for each of the next days, against the shop's daily limit
//
//   <WeekChart days={d.load} today={d.today} />
//
// Plain HTML bars, drawn on the server. Every bar carries its number, and a
// full or closed day says so, so nothing depends on colour.

import type { DayLoad } from '@/server/services/dashboard';

/** '2026-12-26' -> 'Sat' */
function weekday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
}

export default function WeekChart({ days, today }: { days: DayLoad[]; today: string }) {
  const top = Math.max(1, ...days.map((d) => Math.max(d.capacity, d.booked)));
  const pct = (n: number) => `${(n / top) * 100}%`;

  return (
    <ul className="grid grid-cols-7 text-center text-sm">
      {days.map((d) => {
        const isToday = d.date === today;
        const full = !d.closed && d.capacity > 0 && d.booked >= d.capacity;
        const spoken = d.closed ? 'closed' : `${d.booked} of ${d.capacity} pieces${full ? ', full' : ''}`;
        return (
          <li key={d.date} title={d.closed && d.closedReason ? `Closed: ${d.closedReason}` : undefined}>
            <span className="sr-only">
              {isToday ? 'Today' : weekday(d.date)}: {spoken}
            </span>
            <div aria-hidden="true">
              <div className="relative mt-6 h-40">
                {!d.closed && <div className="absolute inset-x-0 border-t border-dashed border-brand-900" style={{ bottom: pct(d.capacity) }} />}
                {d.closed ? (
                  <div className="absolute inset-x-1 inset-y-0 flex items-end justify-center rounded-xl bg-[repeating-linear-gradient(135deg,var(--color-gray-100)_0_6px,transparent_6px_12px)] pb-2 text-xs text-gray-700 sm:inset-x-2">
                    Closed
                  </div>
                ) : (
                  <div
                    className={`absolute inset-x-1 bottom-0 rounded-xl transition-[height] duration-700 ease-sew sm:inset-x-2 ${
                      full ? 'bg-[#b9391f]' : isToday ? 'bg-tape-400' : 'bg-tape-300'
                    }`}
                    style={{ height: d.booked > 0 ? pct(d.booked) : '4px' }}
                  >
                    <span className={`absolute inset-x-0 font-semibold ${full ? 'top-2 text-white' : '-top-6 bg-white/85 text-gray-900'}`}>
                      {full ? 'Full' : d.booked}
                    </span>
                  </div>
                )}
              </div>
              <p className={`mt-2 ${isToday ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>{isToday ? 'Today' : weekday(d.date)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
