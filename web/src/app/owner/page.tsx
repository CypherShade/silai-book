// Owner dashboard [A]
//
// Server Component: calls the services directly (no API round trip, no loading
// spinner, the database is never exposed to the browser).
//
// The owner's jobs for today come first, in three columns: finish these (late
// and due today), call to collect (ready), coming up. Below them, the room left
// for new orders this week and who is working.

import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import WeekChart from '@/components/dashboard/WeekChart';
import { buttonClass } from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Icon from '@/components/ui/Icon';
import { getDashboard, type DashboardOrder } from '@/server/services/dashboard';
import { listKarigars } from '@/server/services/karigars';
import { getPayoutsReport } from '@/server/services/reports';
import { shortDate } from '@/lib/dueInfo';
import { formatDate, formatRs, statusLabel } from '@/lib/format';
import { shopToday } from '@/lib/validators/reports';

export const metadata: Metadata = { title: 'Today' };

/** Orders of one column shown before "more". */
const FIRST = 3;

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** 'Wed, 30 Dec', or '26 Oct 2027' when it is not this year. */
const dueDay = (date: string, today: string) =>
  date.slice(0, 4) === today.slice(0, 4) ? formatDate(date).replace(/ \d{4}$/, '') : shortDate(date, today);

// ---------------------------------------------------------------------------
// One column of orders
// ---------------------------------------------------------------------------

interface Row {
  order: DashboardOrder;
  /** Top right: why this order is in the column. */
  flag: ReactNode;
  /** Under the flag. */
  note: ReactNode;
  /** Shows the customer's phone, to call, in place of the status. */
  call?: boolean;
}

const toPay = (o: DashboardOrder) =>
  o.balance > 0 ? `${formatRs(o.balance)} to pay` : <span className="font-semibold text-thread-700">Paid</span>;

function OrderRow({ order: o, flag, note, call = false }: Row) {
  // "2 × Kurta, Pant" -> "Kurta"
  const firstGarment = o.garments.split(', ')[0]!.replace(/^\d+ × /, '');
  return (
    // The whole row opens the order: the name's link is stretched over it.
    <li className="relative -mx-5 flex min-h-21 items-center gap-3 px-5 py-2 transition-colors hover:bg-brand-50">
      <span className="relative">
        <GarmentIcon garment={firstGarment} className="size-9" />
        {o.pieces > 1 && (
          <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-[11px] font-bold text-white">
            {o.pieces}
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={`/owner/orders/${o.id}`}
          title={`Open order ${o.orderNo}`}
          className="block truncate text-sm font-semibold text-gray-900 after:absolute after:inset-0"
        >
          {o.customerName}
        </Link>
        <p className="truncate text-xs text-gray-600">
          {o.orderNo}, {o.garments}
        </p>
        {call ? (
          <a
            href={`tel:${o.customerPhone}`}
            aria-label={`Call ${o.customerName}, ${o.customerPhone}`}
            className="relative z-10 block w-fit text-xs font-semibold text-gray-900 hover:text-tape-700"
          >
            {o.customerPhone}
          </a>
        ) : (
          <p className="text-xs font-semibold text-gray-900">{statusLabel(o.status)}</p>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold text-gray-900">{flag}</p>
        <p className="mt-0.5 text-xs text-gray-600">{note}</p>
      </div>
    </li>
  );
}

interface ColumnProps {
  title: string;
  hint: ReactNode;
  count: number;
  look: string;
  rows: Row[];
  /** Shown when there are no orders. */
  empty: string;
  action?: ReactNode;
}

function JobColumn({ title, hint, count, look, rows, empty, action }: ColumnProps) {
  const list = (some: Row[]) => (
    <ul className="divide-y divide-gray-100">
      {some.map((r) => (
        <OrderRow key={r.order.id} {...r} />
      ))}
    </ul>
  );
  return (
    <section aria-label={title} className="flex min-w-0 flex-col overflow-hidden rounded-3xl bg-white">
      <header className={`flex min-h-20 items-center gap-3.5 px-5 py-3 ${look}`}>
        <p className="font-display text-4xl">{count}</p>
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-base font-semibold tracking-normal">{title}</h2>
          <p className="text-xs">{hint}</p>
        </div>
        {action}
      </header>
      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
          <Icon name="check" className="size-7 text-thread-600" />
          <p className="text-sm text-gray-700">{empty}</p>
        </div>
      ) : (
        <div className="px-5 py-1">
          {list(rows.slice(0, FIRST))}
          {rows.length > FIRST && (
            <details className="border-t border-gray-100">
              <summary className="rounded-xl py-3 text-sm font-semibold text-brand-700">{rows.length - FIRST} more</summary>
              {list(rows.slice(FIRST))}
            </details>
          )}
        </div>
      )}
    </section>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

// ---------------------------------------------------------------------------

export default async function OwnerDashboardPage() {
  const [d, karigars, payouts] = await Promise.all([
    getDashboard(),
    listKarigars(),
    getPayoutsReport(shopToday().slice(0, 7)),
  ]);
  const team = karigars.filter((k) => k.isActive);
  const limit = d.load.find((day) => !day.closed)?.capacity;
  const toCollect = d.readyNotCollected.reduce((sum, o) => sum + o.balance, 0);

  const finish: Row[] = [
    ...d.overdue.map((o) => ({ order: o, flag: <span className="text-red-900">{days(o.daysLate)} late</span>, note: toPay(o) })),
    ...d.dueToday.map((o) => ({ order: o, flag: <span className="text-tape-700">Due today</span>, note: toPay(o) })),
  ];
  const collect: Row[] = d.readyNotCollected.map((o) => ({
    order: o,
    flag: o.balance > 0 ? <span className="text-tape-700">{formatRs(o.balance)}</span> : <span className="text-thread-700">Paid</span>,
    note: o.daysWaiting ? `Waiting ${days(o.daysWaiting)}` : 'Finished today',
    call: true,
  }));
  const next: Row[] = d.inProgress.map((o) => ({ order: o, flag: dueDay(o.dueDate, d.today), note: toPay(o) }));

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="text-4xl text-gray-900">Today at the shop</h1>
          <p className="text-sm text-gray-700">{formatDate(d.today)}</p>
        </div>
        <Link href="/owner/orders/new" className={`${buttonClass()} max-md:hidden`}>
          <Icon name="plus" />
          New order
        </Link>
      </header>

      <div className="grid gap-4 xl:grid-cols-3">
        <JobColumn
          title="Finish these first"
          hint={`${d.overdue.length} late, ${d.dueToday.length} due today`}
          count={finish.length}
          look="bg-tape-400 text-brand-900"
          rows={finish}
          empty="Nothing is late or due today."
        />
        <JobColumn
          title="Call to collect"
          hint={
            toCollect > 0 ? (
              <>
                Ready, <span className="font-semibold text-ember-light">{formatRs(toCollect)}</span> still to be paid
              </>
            ) : collect.length > 0 ? (
              'Ready and paid'
            ) : (
              'Ready orders'
            )
          }
          count={collect.length}
          look="bg-brand-900 text-white"
          rows={collect}
          empty="No orders are waiting to be collected."
        />
        <JobColumn
          title="Coming up"
          hint={d.counts.comingUp > next.length ? `Next ${next.length} to finish` : 'Next orders to finish'}
          count={d.counts.comingUp}
          look="bg-brand-200 text-brand-900"
          rows={next}
          empty="No other orders in progress. New ones show here once they are booked."
          action={
            <Link href="/owner/board" className={buttonClass('secondary', 'sm')}>
              Open board
            </Link>
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Card
          title="Can I take new orders?"
          className="flex min-w-0 flex-col"
          actions={limit !== undefined && <p className="text-sm text-gray-700">Shop limit: {limit} pieces a day</p>}
        >
          <WeekChart days={d.load} today={d.today} />
        </Card>

        <Card
          title="Karigars"
          className="flex min-w-0 flex-col"
          actions={
            <Link href="/owner/karigars" className={buttonClass('secondary', 'sm')}>
              See all
            </Link>
          }
        >
          {team.length === 0 ? (
            <p className="text-sm text-gray-700">No karigars yet. Add one to start handing out pieces.</p>
          ) : (
            <ul className="-mt-2 divide-y divide-gray-100">
              {team.slice(0, 5).map((k) => (
                <li key={k.id} className="flex items-center gap-3 py-2 text-sm">
                  <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lilac text-xs font-semibold text-brand-800">
                    {initials(k.name)}
                  </span>
                  <p className="min-w-0 flex-1 truncate font-semibold text-gray-900">{k.name}</p>
                  <p className="text-gray-700">
                    {k.openPieces === 0 ? 'Free for work' : `${k.openPieces} open ${k.openPieces === 1 ? 'piece' : 'pieces'}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto pt-3">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-apricot px-4 py-2">
              <p className="text-sm text-tape-900">Earned by karigars this month</p>
              <p className="font-display text-2xl text-gray-900">{formatRs(payouts.totals.amount)}</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
