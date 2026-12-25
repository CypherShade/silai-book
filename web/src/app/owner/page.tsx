// Owner dashboard [A]
//
// Server Component: calls the services directly (no API round trip, no loading
// spinner, the database is never exposed to the browser).
//
// The orders that need the owner come first: late, due today, ready to hand
// over. Then the week's load, what is on the table, and who is working on it.

import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import WeekChart from '@/components/dashboard/WeekChart';
import { buttonClass } from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import { getDashboard, type DashboardOrder } from '@/server/services/dashboard';
import { listKarigars } from '@/server/services/karigars';
import { getPayoutsReport } from '@/server/services/reports';
import { formatDate, formatRs, statusLabel } from '@/lib/format';
import { shopToday } from '@/lib/validators/reports';

export const metadata: Metadata = { title: 'Today' };

/** Orders of one kind shown before "Show more". */
const FIRST = 3;

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

// ---------------------------------------------------------------------------
// Orders that need the owner
// ---------------------------------------------------------------------------

interface Group {
  key: string;
  orders: DashboardOrder[];
  tint: string;
  flag: (o: DashboardOrder) => ReactNode;
  note: (o: DashboardOrder) => string;
}

function OrderTile({ order: o, group }: { order: DashboardOrder; group: Group }) {
  return (
    <li>
      <Link href={`/owner/orders/${o.id}`} className={`block rounded-2xl p-4 transition-shadow hover:ring-2 hover:ring-brand-400 ${group.tint}`}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate font-semibold text-gray-900">{o.customerName}</p>
          <p className="shrink-0 text-sm font-semibold text-gray-900">{group.flag(o)}</p>
        </div>
        <p className="mt-0.5 text-sm text-gray-800">
          {o.garments}, {o.orderNo}
        </p>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-gray-800">
          <p>{group.note(o)}</p>
          <p>{o.balance > 0 ? `${formatRs(o.balance)} to pay` : 'Paid'}</p>
        </div>
      </Link>
    </li>
  );
}

function NeedsYou({ groups }: { groups: Group[] }) {
  const busy = groups.filter((g) => g.orders.length > 0);
  if (busy.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-thread-50 px-6 py-12 text-center">
        <Icon name="check" className="size-8 text-thread-600" />
        <p className="text-gray-800">Nothing is late, due today or waiting to be collected.</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {busy.map((g) => (
        <div key={g.key} className="space-y-3">
          <ul className="space-y-3">
            {g.orders.slice(0, FIRST).map((o) => (
              <OrderTile key={o.id} order={o} group={g} />
            ))}
          </ul>
          {g.orders.length > FIRST && (
            <details className="group">
              <summary className="rounded-xl px-2 py-1 text-sm font-semibold text-brand-700 group-open:mb-3">
                {g.orders.length - FIRST} more {g.key}
              </summary>
              <ul className="space-y-3">
                {g.orders.slice(FIRST).map((o) => (
                  <OrderTile key={o.id} order={o} group={g} />
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Orders in progress
// ---------------------------------------------------------------------------

const STAGES = ['booked', 'cutting', 'stitching', 'ready', 'delivered'];

function Progress({ order: o }: { order: DashboardOrder }) {
  const step = STAGES.indexOf(o.status === 'alteration_requested' ? 'stitching' : o.status);
  return (
    <li>
      <Link href={`/owner/orders/${o.id}`} className="-mx-2 block rounded-xl px-2 py-2 transition-colors hover:bg-brand-50">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 truncate font-semibold text-gray-900">{o.customerName}</span>
          <span className="shrink-0 text-gray-700">{statusLabel(o.status)}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200" aria-hidden="true">
          <div className="h-full rounded-full bg-tape-400" style={{ width: `${Math.max(4, (step / (STAGES.length - 1)) * 100)}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-gray-600">
          {o.orderNo}, due {formatDate(o.dueDate).replace(/ \d{4}$/, '')}
        </p>
      </Link>
    </li>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

const cardLink = 'text-sm font-semibold text-brand-700 underline-offset-4 hover:underline';

// ---------------------------------------------------------------------------

export default async function OwnerDashboardPage() {
  const [d, karigars, payouts] = await Promise.all([
    getDashboard(),
    listKarigars(),
    getPayoutsReport(shopToday().slice(0, 7)),
  ]);
  const team = karigars.filter((k) => k.isActive);
  const limit = d.load.find((day) => !day.closed)?.capacity;

  const groups: Group[] = [
    {
      key: 'late',
      orders: d.overdue,
      tint: 'bg-blush',
      flag: (o) => <span className="text-red-900">{days(o.daysLate)} late</span>,
      note: (o) => statusLabel(o.status),
    },
    {
      key: 'due today',
      orders: d.dueToday,
      tint: 'bg-apricot',
      flag: () => 'Due today',
      note: (o) => statusLabel(o.status),
    },
    {
      key: 'ready to collect',
      orders: d.readyNotCollected,
      tint: 'bg-lilac',
      flag: () => 'Ready',
      note: (o) => (o.daysWaiting ? `Waiting ${days(o.daysWaiting)}` : 'Finished today'),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-normal text-gray-900 lg:text-5xl">Today at the shop</h1>
          <p className="mt-1 text-gray-700">{formatDate(d.today)}</p>
        </div>
        <Link href="/owner/orders/new" className={`${buttonClass()} max-md:hidden`}>
          <Icon name="plus" />
          New order
        </Link>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.45fr]">
        <Card title="Needs you first">
          <NeedsYou groups={groups} />
          <dl className="mt-5 grid grid-cols-3 border-t border-gray-200 pt-4 text-center">
            {[
              { label: 'Late', n: d.overdue.length },
              { label: 'Due today', n: d.dueToday.length },
              { label: 'Ready', n: d.readyNotCollected.length },
            ].map((s) => (
              <div key={s.label} className="flex flex-col-reverse">
                <dt className="text-sm text-gray-700">{s.label}</dt>
                <dd className="font-display text-3xl text-gray-900">{s.n}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <div className="grid min-w-0 gap-5">
          <Card title="This week’s work" actions={limit !== undefined && <p className="text-sm text-gray-700">Shop limit: {limit} a day</p>}>
            <WeekChart days={d.load} today={d.today} />
          </Card>

          <div className="grid items-start gap-5 sm:grid-cols-2">
            <Card title="In progress" actions={<Link href="/owner/board" className={cardLink}>Open board</Link>}>
              {d.inProgress.length === 0 ? (
                <p className="text-sm text-gray-700">No orders on the table. New ones show here once they are booked.</p>
              ) : (
                <ul className="-my-2 space-y-1">
                  {d.inProgress.map((o) => (
                    <Progress key={o.id} order={o} />
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Karigars" actions={<Link href="/owner/karigars" className={cardLink}>See all</Link>}>
              {team.length === 0 ? (
                <p className="text-sm text-gray-700">No karigars yet. Add one to start handing out pieces.</p>
              ) : (
                <ul className="space-y-4">
                  {team.slice(0, 5).map((k) => (
                    <li key={k.id} className="flex items-center gap-3">
                      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lilac text-sm font-semibold text-brand-800">
                        {initials(k.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">{k.name}</p>
                        <p className="text-sm text-gray-700">
                          {k.openPieces === 0 ? 'Free for work' : `${k.openPieces} open ${k.openPieces === 1 ? 'piece' : 'pieces'}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 border-t border-gray-200 pt-4">
                <p className="text-sm text-gray-700">Earned by karigars this month</p>
                <p className="font-display text-3xl text-gray-900">{formatRs(payouts.totals.amount)}</p>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
