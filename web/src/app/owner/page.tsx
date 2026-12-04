// Owner dashboard [A]
//
// Server Component: calls the dashboard service directly (no API round trip,
// no loading spinner, the database is never exposed to the browser).

import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import Card from '@/components/ui/Card';
import { getDashboard, type DashboardOrder, type DayLoad } from '@/server/services/dashboard';
import { formatDate, formatRs, statusLabel } from '@/lib/format';

export const metadata: Metadata = { title: 'Dashboard' };

// ---------------------------------------------------------------------------
// Stat tiles: label + value in text colours (no chart for single numbers)
// ---------------------------------------------------------------------------

function StatTile({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{value.toLocaleString('en-PK')}</p>
    </>
  );
  const box = 'rounded-xl border border-gray-200 bg-white p-4';
  return href ? (
    <Link href={href} className={`${box} block hover:border-teal-300`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

// ---------------------------------------------------------------------------
// Order lists
// ---------------------------------------------------------------------------

function OrderList({
  orders,
  empty,
  detail,
}: {
  orders: DashboardOrder[];
  empty: string;
  detail: (o: DashboardOrder) => ReactNode;
}) {
  if (orders.length === 0) return <p className="text-sm text-gray-600">{empty}</p>;
  return (
    <ul className="-my-2 divide-y divide-gray-100">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/owner/orders/${o.id}`} className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-2 hover:bg-gray-50">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900">
                {o.orderNo} · <span className="font-normal">{o.customerName}</span>
              </p>
              <p className="text-xs text-gray-500">
                {o.pieces} {o.pieces === 1 ? 'piece' : 'pieces'} · {statusLabel(o.status)} · due {formatDate(o.dueDate)}
              </p>
            </div>
            <div className="shrink-0 text-right text-xs">{detail(o)}</div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Load meter list: one row per day, fill colour = how full, plus a text label
// so the state never relies on colour alone.
// ---------------------------------------------------------------------------

function loadLevel(day: DayLoad): { fill: string; track: string; label: string | null } {
  const ratio = day.capacity > 0 ? day.booked / day.capacity : day.booked > 0 ? 1 : 0;
  if (ratio >= 1) return { fill: 'bg-red-600', track: 'bg-red-100', label: 'Full' };
  if (ratio >= 0.8) return { fill: 'bg-amber-500', track: 'bg-amber-100', label: 'Nearly full' };
  return { fill: 'bg-teal-600', track: 'bg-teal-100', label: null };
}

function LoadList({ load, today }: { load: DayLoad[]; today: string }) {
  return (
    <ul className="space-y-3">
      {load.map((day) => {
        const name = day.date === today ? 'Today' : formatDate(day.date).replace(/ \d{4}$/, '');
        if (day.closed) {
          return (
            <li key={day.date} className="grid grid-cols-[7rem_1fr] items-center gap-3 text-sm sm:grid-cols-[8rem_1fr_6rem]">
              <span className="text-gray-900">{name}</span>
              <span className="text-gray-500 sm:col-span-2">Closed{day.closedReason ? ` · ${day.closedReason}` : ''}</span>
            </li>
          );
        }
        const level = loadLevel(day);
        const pct = day.capacity > 0 ? Math.min(100, Math.round((day.booked / day.capacity) * 100)) : 0;
        return (
          <li key={day.date} className="grid grid-cols-[7rem_1fr] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[8rem_1fr_6rem]">
            <span className="text-gray-900">{name}</span>
            <span className="text-right tabular-nums text-gray-700 sm:order-last">
              {day.booked} / {day.capacity}
              {level.label && <span className="ml-1 text-xs text-gray-500">· {level.label}</span>}
            </span>
            <div
              role="meter"
              aria-label={`${name}: ${day.booked} of ${day.capacity} pieces booked`}
              aria-valuemin={0}
              aria-valuemax={day.capacity}
              aria-valuenow={Math.min(day.booked, day.capacity)}
              title={`${day.booked} of ${day.capacity} pieces booked`}
              className={`col-span-2 h-2 overflow-hidden rounded-full sm:col-span-1 ${level.track}`}
            >
              {pct > 0 && <div className={`h-full rounded-full ${level.fill}`} style={{ width: `${pct}%` }} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function OwnerDashboardPage() {
  const d = await getDashboard();
  const { counts } = d;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-600">{formatDate(d.today)}</p>
        </div>
        <Link
          href="/owner/orders/new"
          className="inline-flex h-10 items-center rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800"
        >
          New order
        </Link>
      </header>

      <section aria-label="Orders by status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Booked" value={counts.booked} href="/owner/board" />
        <StatTile label="Cutting" value={counts.cutting} href="/owner/board" />
        <StatTile label="Stitching" value={counts.stitching} href="/owner/board" />
        <StatTile label="Alteration" value={counts.alterationRequested} href="/owner/board" />
        <StatTile label="Ready to collect" value={counts.ready} href="/owner/board" />
        <StatTile label="Delivered, last 30 days" value={counts.delivered30d} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`Due today (${d.dueToday.length})`}>
          <OrderList
            orders={d.dueToday}
            empty="Nothing left to finish today."
            detail={(o) => <span className="text-gray-700">{formatRs(o.balance)} due</span>}
          />
        </Card>

        <Card title={`Overdue (${d.overdue.length})`}>
          <OrderList
            orders={d.overdue}
            empty="No overdue orders."
            detail={(o) => (
              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                <span aria-hidden="true">⚠</span>
                {o.daysLate} {o.daysLate === 1 ? 'day' : 'days'} late
              </span>
            )}
          />
        </Card>

        <Card title={`Ready, not collected (${d.readyNotCollected.length})`}>
          <OrderList
            orders={d.readyNotCollected}
            empty="Every ready order has been collected."
            detail={(o) => (
              <>
                <p className="text-gray-700">{o.balance > 0 ? `${formatRs(o.balance)} to collect` : 'Paid'}</p>
                {o.daysWaiting !== null && (
                  <p className="text-gray-500">
                    waiting {o.daysWaiting} {o.daysWaiting === 1 ? 'day' : 'days'}
                  </p>
                )}
              </>
            )}
          />
        </Card>

        <Card title="Next 7 days">
          <LoadList load={d.load} today={d.today} />
        </Card>
      </div>
    </div>
  );
}
