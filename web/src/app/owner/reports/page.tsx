// Reports with charts + CSV export [B]
//
// Server Component: calls the reports service directly (no API round trip, no
// loading spinner, the database is never exposed to the browser) and hands
// plain data to the Recharts Client Components in components/charts.
//
// The filters are plain GET forms, so they work without JavaScript:
//   ?from=&to=   Eid-rush load window (YYYY-MM-DD)
//   ?month=      karigar payouts month (YYYY-MM)
// A bad value falls back to the default instead of failing the page.
// CSV downloads go to the streamed /api/reports/*/export Route Handlers.

import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { buttonClass } from '@/components/ui/Button';
import StatusBadge from '@/components/orders/StatusBadge';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Icon from '@/components/ui/Icon';
import SummaryBox from '@/components/ui/SummaryBox';
import { LoadChart, RevenueChart } from '@/components/charts/ReportCharts';
import { requireSession } from '@/server/auth/session';
import {
  getLoadReport,
  getPayoutsReport,
  getRevenueReport,
  getTurnaroundReport,
} from '@/server/services/reports';
import {
  loadQuerySchema,
  payoutsQuerySchema,
  rangeQuerySchema,
  revenueQuerySchema,
  shopToday,
  type OutstandingOrder,
} from '@/lib/validators/reports';
import { addDays } from '@/lib/validators/order';
import { shortDate } from '@/lib/dueInfo';
import { formatDate, formatRs } from '@/lib/format';
import { fieldClass } from '@/components/ui/Input';

export const metadata: Metadata = { title: 'Reports' };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** '2026-12' -> 'December 2026' */
function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function DataTable({ caption, head, children }: { caption: string; head: ReactNode; children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-gray-200 text-sm text-gray-600">{head}</thead>
        <tbody className="divide-y divide-gray-100 tabular-nums">{children}</tbody>
      </table>
    </div>
  );
}

const th = 'px-2 py-2 font-medium whitespace-nowrap first:pl-5 last:pr-5';
const thR = `${th} text-right`;
const td = 'px-2 py-2 text-gray-800 first:pl-5 last:pr-5';
const tdR = `${td} text-right whitespace-nowrap`;

/** Under a chart: what the colours mean, and the same numbers as a table. */
function ChartNotes({ colours, children }: { colours: [look: string, name: string][]; children: ReactNode }) {
  return (
    <div className="relative mt-2">
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700 sm:absolute sm:top-0.5 sm:right-0">
        {colours.map(([look, name]) => (
          <li key={name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2.5 rounded-sm ${look}`} />
            {name}
          </li>
        ))}
      </ul>
      <details>
        <summary className="w-fit text-sm font-semibold text-brand-700 hover:text-tape-700">Show the numbers</summary>
        <div className="mt-3 max-h-80 overflow-y-auto">{children}</div>
      </details>
    </div>
  );
}

const secondary = buttonClass('secondary');

/** A box with its label in front, for the filter rows. */
function Filter({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm font-semibold text-gray-800">
      {label}
      {children}
    </label>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="text-sm font-semibold text-gray-800">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

const PANEL = 'min-w-0 rounded-3xl bg-white p-5';

function PanelTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="mb-3">
      <h2 className="text-xl text-gray-900">{title}</h2>
      <p className="text-sm text-gray-700">{children}</p>
    </header>
  );
}

/** The coloured top of a list. */
function ListHeader({ title, hint, look, children }: { title: string; hint: string; look: string; children: ReactNode }) {
  return (
    <header className={`flex min-h-16 items-center justify-between gap-3 px-5 py-2 text-brand-900 ${look}`}>
      <div>
        <h2 className="font-sans text-base font-semibold tracking-normal">{title}</h2>
        <p className="text-xs">{hint}</p>
      </div>
      {children}
    </header>
  );
}

/** Balances shown before "Show all". */
const FIRST = 6;
const BALANCE_ROW = 'grid grid-cols-[1.45fr_1.05fr_.85fr_1.15fr_.8fr_1rem] items-center gap-2 px-5';

function BalanceRow({ order: o, today }: { order: OutstandingOrder; today: string }) {
  const late = o.dueDate < today && o.status !== 'ready' && o.status !== 'delivered';
  return (
    // The whole row opens the order: the name's link is stretched over it.
    <li className={`relative min-h-14 py-1.5 text-sm text-gray-900 transition-colors hover:bg-brand-50 ${BALANCE_ROW}`}>
      <div className="min-w-0">
        <Link href={`/owner/orders/${o.id}`} title={`Open order ${o.orderNo}`} className="block truncate font-semibold after:absolute after:inset-0">
          {o.customerName}
        </Link>
        <p className="text-xs text-gray-600">
          {o.orderNo}, {o.customerPhone}
        </p>
      </div>
      <div>
        <p>{shortDate(o.dueDate, today)}</p>
        {late && <p className="text-xs font-semibold text-red-900">Late</p>}
      </div>
      <div>
        <StatusBadge status={o.status} />
      </div>
      <div>
        <p className="text-xs text-gray-700">
          {formatRs(o.paid)} of {formatRs(o.total)}
        </p>
        <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-apricot">
          <div className="h-full bg-thread-400" style={{ width: `${o.total > 0 ? Math.min(100, (o.paid / o.total) * 100) : 0}%` }} />
        </div>
      </div>
      <p className="text-right font-bold tabular-nums text-tape-700">{formatRs(o.balance)}</p>
      <Icon name="right" className="size-4 text-gray-500" />
    </li>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-600">{children}</p>;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function OwnerReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireSession(['owner']);
  const sp = await searchParams;
  const today = shopToday();

  const loadQ = loadQuerySchema(today).safeParse({ from: first(sp.from), to: first(sp.to) });
  const { from: loadFrom, to: loadTo } = loadQ.success ? loadQ.data : loadQuerySchema(today).parse({});
  const payQ = payoutsQuerySchema(today).safeParse({ month: first(sp.month) });
  const { month } = payQ.success ? payQ.data : payoutsQuerySchema(today).parse({});
  const revenueRange = revenueQuerySchema(today).parse({});
  const turnRange = rangeQuerySchema(today, 90).parse({});

  const [load, payouts, revenue, turnaround] = await Promise.all([
    getLoadReport(loadFrom, loadTo),
    getPayoutsReport(month),
    getRevenueReport(revenueRange.from, revenueRange.to),
    getTurnaroundReport(turnRange.from, turnRange.to),
  ]);

  const thisMonth = revenue.months.at(-1);
  const owed = revenue.outstanding;
  const topPay = Math.max(1, ...payouts.karigars.map((k) => k.amount));
  const slowest = Math.max(0.1, ...turnaround.garments.map((g) => g.avgDaysToDeliver));
  const filterError = (!loadQ.success || !payQ.success) && (
    <p role="alert" className="rounded-xl border border-tape-300 bg-tape-50 px-4 py-2 text-sm text-tape-900">
      Some filter values were not valid, so the defaults are shown.{' '}
      {!loadQ.success && (loadQ.error.issues[0]?.message ?? '')}
      {!payQ.success && (payQ.error.issues[0]?.message ?? '')}
    </p>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-4">
        <h1 className="text-4xl text-gray-900">Reports</h1>
        <p className="text-sm text-gray-700">{formatDate(today)}</p>
      </header>

      {filterError}

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryBox value={formatRs(owed.total)} label="Still to collect" hint={`${owed.count} ${owed.count === 1 ? 'order' : 'orders'}`} look="orange" />
        <SummaryBox value={formatRs(thisMonth?.received ?? 0)} label="Received" hint={monthName(revenue.to)} look="dark" />
        <SummaryBox
          value={load.totals.booked.toLocaleString('en-PK')}
          label={load.totals.booked === 1 ? 'Piece booked' : 'Pieces booked'}
          hint={`${shortDate(loadFrom, today)} to ${shortDate(loadTo, today)}`}
          look="purple"
        />
        <SummaryBox
          value={String(load.totals.fullDays)}
          label={load.totals.fullDays === 1 ? 'Full day' : 'Full days'}
          hint={`${load.totals.nearlyFullDays} nearly full`}
          look="cream"
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        {/* -------------------------------------------------------------- Load */}
        <section className={PANEL}>
          <PanelTitle title="How busy is the shop?">
            {load.totals.peak ? (
              <>
                <strong>
                  {load.totals.booked} of {load.totals.capacity}
                </strong>{' '}
                places are taken. Busiest day: <strong>{formatDate(load.totals.peak.date)}</strong> with {load.totals.peak.booked} of{' '}
                {load.totals.peak.capacity} pieces.
              </>
            ) : (
              'Nothing is booked in this window yet.'
            )}
          </PanelTitle>
          <form method="get" className="mb-3 flex flex-wrap items-center gap-2">
            <input type="hidden" name="month" value={month} />
            <Filter label="From">
              <input type="date" name="from" defaultValue={loadFrom} className={`${fieldClass} w-36! font-normal`} />
            </Filter>
            <Filter label="To">
              <input type="date" name="to" defaultValue={loadTo} className={`${fieldClass} w-36! font-normal`} />
            </Filter>
            <button type="submit" className={secondary}>
              Show
            </button>
            {/* A full page load, like Show beside it: a <Link> to the same page can stay on the old dates in production. */}
            <a href={`/owner/reports?month=${month}&from=${today}&to=${addDays(today, 29)}`} className={secondary}>
              Next 30 days
            </a>
          </form>
          <LoadChart days={load.days} />
          <ChartNotes
            colours={[
              ['bg-[#7a5496]', 'Booked'],
              ['bg-brand-100', 'Free'],
              ['bg-[#b9391f]', 'Full day'],
              ['bg-gray-300', 'Closed'],
            ]}
          >
            <DataTable
              caption="Pieces booked per due date"
              head={
                <tr>
                  <th scope="col" className={th}>Due date</th>
                  <th scope="col" className={thR}>Booked</th>
                  <th scope="col" className={thR}>Capacity</th>
                  <th scope="col" className={th}>State</th>
                </tr>
              }
            >
              {load.days.map((d) => {
                const state = d.closed
                  ? `Closed${d.closedReason ? `, ${d.closedReason}` : ''}`
                  : d.capacity > 0 && d.booked >= d.capacity
                    ? 'Full'
                    : d.capacity > 0 && d.booked / d.capacity >= 0.8
                      ? 'Nearly full'
                      : '';
                return (
                  <tr key={d.date}>
                    <td className={td}>{formatDate(d.date)}</td>
                    <td className={tdR}>{d.booked}</td>
                    <td className={tdR}>{d.closed ? '–' : d.capacity}</td>
                    <td className={`${td} ${state === 'Full' ? 'font-medium text-red-700' : ''}`}>{state}</td>
                  </tr>
                );
              })}
            </DataTable>
          </ChartNotes>
        </section>

        {/* ----------------------------------------------------------- Revenue */}
        <section className={PANEL}>
          <PanelTitle title={`Money in, last ${revenue.months.length} months`}>
            <strong>{formatRs(revenue.totals.received)}</strong> received, <strong>{formatRs(revenue.totals.booked)}</strong> of new orders booked (
            {revenue.totals.orders} {revenue.totals.orders === 1 ? 'order' : 'orders'}, cancelled ones left out).
          </PanelTitle>
          <RevenueChart months={revenue.months} />
          <ChartNotes
            colours={[
              ['bg-[#7a5496]', 'Received'],
              ['bg-[#e0701f]', 'Orders booked'],
            ]}
          >
            <DataTable
              caption="Revenue per month"
              head={
                <tr>
                  <th scope="col" className={th}>Month</th>
                  <th scope="col" className={thR}>Advance</th>
                  <th scope="col" className={thR}>Balance</th>
                  <th scope="col" className={thR}>Other</th>
                  <th scope="col" className={thR}>Received</th>
                  <th scope="col" className={thR}>Orders booked</th>
                </tr>
              }
            >
              {revenue.months.map((m) => (
                <tr key={m.month}>
                  <td className={td}>{monthName(m.month)}</td>
                  <td className={tdR}>{formatRs(m.advance)}</td>
                  <td className={tdR}>{formatRs(m.balance)}</td>
                  <td className={tdR}>{formatRs(m.other)}</td>
                  <td className={`${tdR} font-medium`}>{formatRs(m.received)}</td>
                  <td className={tdR}>
                    {formatRs(m.booked)} <span className="text-gray-600">({m.orders})</span>
                  </td>
                </tr>
              ))}
            </DataTable>
          </ChartNotes>
        </section>

        {/* ------------------------------------------------------- Outstanding */}
        <section aria-label="Outstanding balances" className="peer min-w-0 overflow-hidden rounded-3xl bg-white">
          <ListHeader title={`Still to collect (${owed.count})`} hint="Soonest due first" look="bg-tape-400">
            <p className="font-display text-2xl">{formatRs(owed.total)}</p>
          </ListHeader>
          {owed.orders.length === 0 ? (
            <div className="p-5">
              <Empty>Every open order is fully paid.</Empty>
            </div>
          ) : (
            <div className="overflow-x-auto pb-3">
              <div className="min-w-xl">
                <div className={`border-b border-gray-200 py-2 text-xs font-medium text-gray-600 ${BALANCE_ROW}`}>
                  <p>Customer and order</p>
                  <p>Due</p>
                  <p>Status</p>
                  <p>Paid of total</p>
                  <p className="text-right">Balance</p>
                </div>
                <ul className="divide-y divide-gray-100">
                  {owed.orders.slice(0, FIRST).map((o) => (
                    <BalanceRow key={o.id} order={o} today={today} />
                  ))}
                </ul>
                {owed.orders.length > FIRST && (
                  <details className="group border-t border-gray-100">
                    <summary className="px-5 pt-3 pb-1 text-sm font-semibold text-brand-700 hover:text-tape-700">
                      <span className="group-open:hidden">Show all {owed.orders.length}</span>
                      <span className="hidden group-open:inline">Show less</span>
                    </summary>
                    <ul className="divide-y divide-gray-100">
                      {owed.orders.slice(FIRST).map((o) => (
                        <BalanceRow key={o.id} order={o} today={today} />
                      ))}
                    </ul>
                  </details>
                )}
              </div>
              {owed.count > owed.orders.length && (
                <p className="mt-3 px-5 text-xs text-gray-600">
                  The {owed.orders.length} soonest due of {owed.count} are listed. The total above counts all of them.
                </p>
              )}
            </div>
          )}
        </section>

        {/* ----------------------------------------------------------- Payouts */}
        <section aria-label="Karigar payouts" className="flex min-w-0 peer-has-[details[open]]:self-start flex-col overflow-hidden rounded-3xl bg-white">
          <ListHeader
            title={`Karigar payouts: ${monthName(month)}`}
            hint={`${formatRs(payouts.totals.unpaid)} still to pay for ${payouts.totals.pieces} ${payouts.totals.pieces === 1 ? 'piece' : 'pieces'}`}
            look="bg-brand-200"
          >
            <a href={`/api/reports/payouts/export?month=${month}`} className={buttonClass('secondary', 'sm')} download>
              <Icon name="download" className="size-4" />
              Download CSV
            </a>
          </ListHeader>
          <div className="flex flex-1 flex-col gap-3 px-5 pt-3 pb-5">
            <form method="get" className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="from" value={loadFrom} />
              <input type="hidden" name="to" value={loadTo} />
              <Filter label="Month">
                <input type="month" name="month" defaultValue={month} className={`${fieldClass} w-44! font-normal`} />
              </Filter>
              <button type="submit" className={secondary}>
                Show
              </button>
            </form>

            {payouts.karigars.length === 0 ? (
              <Empty>No pieces were delivered in {monthName(month)}, so no payouts are due.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums">
                  <caption className="sr-only">Karigar payouts for {monthName(month)}</caption>
                  <thead className="border-b border-gray-200 text-xs text-gray-600 *:*:py-2 *:*:font-medium">
                    <tr>
                      <th scope="col">Karigar</th>
                      <th scope="col" className="pl-3 text-right">Pieces</th>
                      <th scope="col" className="pl-3 text-right">Earned</th>
                      <th scope="col" className="pl-3 text-right">Paid</th>
                      <th scope="col" className="pl-3 text-right">Unpaid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-900">
                    {payouts.karigars.map((k) => (
                      <tr key={k.karigarId} className="h-14">
                        <td className="w-1/2 py-1.5">
                          <p className="font-semibold">
                            {k.name} <span className="text-xs font-normal text-gray-600">{k.phone}</span>
                          </p>
                          <div aria-hidden="true" className="mt-1.5 h-2 rounded-full bg-brand-100">
                            <div className="h-full rounded-full bg-[#7a5496]" style={{ width: `${(k.amount / topPay) * 100}%` }} />
                          </div>
                        </td>
                        <td className="pl-3 text-right">{k.pieces}</td>
                        <td className="pl-3 text-right font-semibold whitespace-nowrap">{formatRs(k.amount)}</td>
                        <td className="pl-3 text-right whitespace-nowrap">{formatRs(k.paid)}</td>
                        <td className="pl-3 text-right font-bold whitespace-nowrap text-tape-700">{formatRs(k.unpaid)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="font-bold text-gray-900 *:*:bg-apricot *:*:py-2.5">
                    <tr>
                      <th scope="row" className="rounded-l-2xl pl-3">Total</th>
                      <td className="pl-3 text-right">{payouts.totals.pieces}</td>
                      <td className="pl-3 text-right whitespace-nowrap">{formatRs(payouts.totals.amount)}</td>
                      <td className="pl-3 text-right whitespace-nowrap">{formatRs(payouts.totals.paid)}</td>
                      <td className="rounded-r-2xl pr-2 pl-3 text-right whitespace-nowrap">{formatRs(payouts.totals.unpaid)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* -------------------------------------------------------- Turnaround */}
        <section className={PANEL}>
          <PanelTitle title="How long does a piece take?">
            Booking to delivery, {shortDate(turnRange.from, today)} to {shortDate(turnRange.to, today)}.{' '}
            {turnaround.garments.length > 0 && (
              <>
                <strong>
                  {turnaround.totals.pieces} {turnaround.totals.pieces === 1 ? 'piece' : 'pieces'}
                </strong>
                , on average <strong>{turnaround.totals.avgDaysToDeliver} days</strong>, <strong>{turnaround.totals.onTimePct}% on time</strong>.
              </>
            )}
          </PanelTitle>
          {turnaround.garments.length === 0 ? (
            <Empty>No orders were delivered in the last 90 days.</Empty>
          ) : (
            <ul className="divide-y divide-gray-100">
              {turnaround.garments.map((g) => (
                <li key={g.garmentCode} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2 text-sm text-gray-900 sm:flex-nowrap">
                  <GarmentIcon garment={g.garmentCode} className="size-10" />
                  <div className="w-24 sm:w-28">
                    <p className="font-semibold">{g.garmentName}</p>
                    <p className="text-xs text-gray-600">
                      {g.pieces} {g.pieces === 1 ? 'piece' : 'pieces'}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {g.avgDaysToDeliver > 0 && (
                        <div aria-hidden="true" className="h-3 rounded-r bg-[#7a5496]" style={{ width: `${(g.avgDaysToDeliver / slowest) * 68}%` }} />
                      )}
                      <strong className="whitespace-nowrap">
                        {g.avgDaysToDeliver} {g.avgDaysToDeliver === 1 ? 'day' : 'days'}
                      </strong>
                    </div>
                    {g.avgDaysToReady !== null && <p className="text-xs text-gray-600">Ready after {g.avgDaysToReady} days</p>}
                  </div>
                  {/* Phones: on its own line, under the garment name */}
                  <span className="ml-13 rounded-full bg-thread-100 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-thread-800 sm:ml-0">
                    {g.onTime} on time ({g.onTimePct}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ------------------------------------------------------- Orders CSV */}
        <section className="flex min-w-0 flex-col rounded-3xl bg-lilac p-5">
          <PanelTitle title="Export orders (CSV)">
            Every order in the date range with customer, pieces, total, paid and balance. Up to one year at a time.
          </PanelTitle>
          <form method="get" action="/api/reports/orders/export" className="mt-auto grid gap-3 sm:grid-cols-3">
            <Field label="From">
              <input type="date" name="from" defaultValue={addDays(today, -29)} required className={`${fieldClass} font-normal`} />
            </Field>
            <Field label="To">
              <input type="date" name="to" defaultValue={today} required className={`${fieldClass} font-normal`} />
            </Field>
            <Field label="By">
              <select name="by" defaultValue="booked" className={`${fieldClass} font-normal`}>
                <option value="booked">Booking date</option>
                <option value="due">Due date</option>
              </select>
            </Field>
            <button type="submit" className={`${buttonClass()} sm:col-span-3`}>
              <Icon name="download" className="size-4" />
              Download CSV
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
