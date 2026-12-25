// Owner dashboard [A]
//
// Server Component: calls the dashboard service directly (no API round trip,
// no loading spinner, the database is never exposed to the browser).

import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import StatusBadge from '@/components/orders/StatusBadge';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import StatTile from '@/components/ui/StatTile';
import TapeMeter from '@/components/ui/TapeMeter';
import { getDashboard, type DashboardOrder, type DayLoad } from '@/server/services/dashboard';
import { formatDate, formatRs } from '@/lib/format';
import { buttonClass } from '@/components/ui/Button';

export const metadata: Metadata = { title: 'Dashboard' };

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
  if (orders.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-gray-600">
        <Icon name="check" className="size-5 text-thread-500" />
        {empty}
      </p>
    );
  }
  return (
    <ul className="-my-2 divide-y divide-gray-100">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/owner/orders/${o.id}`} className="-mx-2 flex items-start justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-brand-50">
            <div className="min-w-0">
              <p className="font-semibold text-gray-900">{o.customerName}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-600">
                {o.orderNo}, {o.pieces} {o.pieces === 1 ? 'piece' : 'pieces'} <StatusBadge status={o.status} />
              </p>
              <p className="mt-0.5 text-xs text-gray-600">Due {formatDate(o.dueDate)}</p>
            </div>
            <div className="shrink-0 text-right text-sm">{detail(o)}</div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Load: one measuring tape per day, plus a text label so a full day never
// relies on colour alone.
// ---------------------------------------------------------------------------

function loadLabel(day: DayLoad): string | null {
  const ratio = day.capacity > 0 ? day.booked / day.capacity : day.booked > 0 ? 1 : 0;
  if (ratio >= 1) return 'Full';
  return ratio >= 0.8 ? 'Nearly full' : null;
}

function LoadList({ load, today }: { load: DayLoad[]; today: string }) {
  return (
    <ul className="space-y-4">
      {load.map((day) => {
        const name = day.date === today ? 'Today' : formatDate(day.date).replace(/ \d{4}$/, '');
        const label = loadLabel(day);
        return (
          <li key={day.date} className="text-sm">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className="text-gray-900">{name}</span>
              {day.closed ? (
                <span className="text-gray-600">Closed{day.closedReason ? `, ${day.closedReason}` : ''}</span>
              ) : (
                <span className="tabular-nums text-gray-700">
                  {label && (
                    <span className={`mr-2 font-semibold ${label === 'Full' ? 'text-red-700' : 'text-tape-700'}`}>{label}</span>
                  )}
                  {day.booked} of {day.capacity}
                </span>
              )}
            </div>
            {!day.closed && (
              <TapeMeter value={day.booked} max={day.capacity} label={`${name}: ${day.booked} of ${day.capacity} pieces booked`} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------

const num = (n: number) => n.toLocaleString('en-PK');

export default async function OwnerDashboardPage() {
  const d = await getDashboard();
  const { counts } = d;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-gray-600">{formatDate(d.today)}</p>
        </div>
        <Link
          href="/owner/orders/new"
          className={buttonClass()}
        >
          <Icon name="plus" />
          New order
        </Link>
      </header>

      <section aria-label="Orders by status" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Booked" value={num(counts.booked)} href="/owner/board?status=booked" />
        <StatTile label="Cutting" value={num(counts.cutting)} href="/owner/board?status=cutting" />
        <StatTile label="Stitching" value={num(counts.stitching)} href="/owner/board?status=stitching" />
        <StatTile
          label="Alteration"
          value={num(counts.alterationRequested)}
          href="/owner/board?status=alteration_requested"
          attention={counts.alterationRequested > 0}
        />
        <StatTile label="Ready to collect" value={num(counts.ready)} href="/owner/board?status=ready" />
        <StatTile label="Delivered, last 30 days" value={num(counts.delivered30d)} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`Overdue (${d.overdue.length})`} className={d.overdue.length > 0 ? 'border-red-300' : ''}>
          <OrderList
            orders={d.overdue}
            empty="No overdue orders."
            detail={(o) => (
              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                <Icon name="alert" className="size-4" />
                {o.daysLate} {o.daysLate === 1 ? 'day' : 'days'} late
              </span>
            )}
          />
        </Card>

        <Card title={`Due today (${d.dueToday.length})`}>
          <OrderList
            orders={d.dueToday}
            empty="Nothing left to finish today."
            detail={(o) => <span className="text-gray-700">{formatRs(o.balance)} due</span>}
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
                  <p className="text-gray-600">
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
