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
import Card from '@/components/ui/Card';
import { LoadChart, PayoutsChart, RevenueChart, TurnaroundChart } from '@/components/charts/ReportCharts';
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
} from '@/lib/validators/reports';
import { addDays } from '@/lib/validators/order';
import { formatDate, formatRs, statusLabel } from '@/lib/format';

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

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{value}</p>
      {note && <p className="mt-0.5 text-xs text-gray-500">{note}</p>}
    </div>
  );
}

function DataTable({ caption, head, children }: { caption: string; head: ReactNode; children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">{head}</thead>
        <tbody className="divide-y divide-gray-100 tabular-nums">{children}</tbody>
      </table>
    </div>
  );
}

const th = 'px-3 py-2 font-medium sm:px-5';
const thR = `${th} text-right`;
const td = 'px-3 py-2 text-gray-800 sm:px-5';
const tdNum = 'px-3 py-2 sm:px-5 text-right whitespace-nowrap text-gray-800';
const tdR = tdNum;

function TableToggle({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="mt-4 group">
      <summary className="cursor-pointer text-sm font-medium text-teal-700 hover:underline">{label}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

const fieldClass =
  'block h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:outline-2 focus:outline-teal-700';
const buttonClass =
  'inline-flex h-10 items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 hover:bg-gray-50';
const primaryClass =
  'inline-flex h-10 items-center rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="text-sm font-medium text-gray-800">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-gray-50 px-4 py-6 text-center text-sm text-gray-600">{children}</p>;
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
  const filterError = (!loadQ.success || !payQ.success) && (
    <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      Some filter values were not valid, so the defaults are shown.{' '}
      {!loadQ.success && (loadQ.error.issues[0]?.message ?? '')}
      {!payQ.success && (payQ.error.issues[0]?.message ?? '')}
    </p>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900">Reports</h1>
        <p className="text-sm text-gray-600">{formatDate(today)}</p>
      </header>

      {filterError}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Pieces booked ahead"
          value={load.totals.booked.toLocaleString('en-PK')}
          note={`${formatDate(loadFrom)} – ${formatDate(loadTo)}`}
        />
        <StatTile
          label="Full days"
          value={String(load.totals.fullDays)}
          note={`${load.totals.nearlyFullDays} nearly full`}
        />
        <StatTile label="Received this month" value={formatRs(thisMonth?.received ?? 0)} note={monthName(revenue.to)} />
        <StatTile
          label="Outstanding balances"
          value={formatRs(revenue.outstanding.total)}
          note={`${revenue.outstanding.count} ${revenue.outstanding.count === 1 ? 'order' : 'orders'}`}
        />
      </section>

      {/* ---------------------------------------------------------------- Load */}
      <Card title="Eid-rush load: pieces booked per due date">
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="month" value={month} />
          <Field label="From">
            <input type="date" name="from" defaultValue={loadFrom} className={fieldClass} />
          </Field>
          <Field label="To">
            <input type="date" name="to" defaultValue={loadTo} className={fieldClass} />
          </Field>
          <button type="submit" className={buttonClass}>
            Show
          </button>
          <Link href={`/owner/reports?month=${month}&from=${today}&to=${addDays(today, 29)}`} className="h-10 content-center text-sm text-teal-700 hover:underline">
            Next 30 days
          </Link>
        </form>

        {load.totals.peak ? (
          <p className="mb-3 text-sm text-gray-700">
            Busiest day: <strong>{formatDate(load.totals.peak.date)}</strong> with {load.totals.peak.booked} of{' '}
            {load.totals.peak.capacity} pieces. Red bars are full days.
          </p>
        ) : (
          <p className="mb-3 text-sm text-gray-700">Nothing is booked in this window yet.</p>
        )}
        <LoadChart days={load.days} />

        <TableToggle label="Show the numbers">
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
                ? `Closed${d.closedReason ? ` · ${d.closedReason}` : ''}`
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
        </TableToggle>
      </Card>

      {/* ------------------------------------------------------------- Revenue */}
      <Card title={`Revenue: ${monthName(revenue.from)} – ${monthName(revenue.to)}`}>
        <p className="mb-3 text-sm text-gray-700">
          {formatRs(revenue.totals.received)} received and {formatRs(revenue.totals.booked)} of new orders booked (
          {revenue.totals.orders} {revenue.totals.orders === 1 ? 'order' : 'orders'}, cancelled ones left out).
        </p>
        <RevenueChart months={revenue.months} />
        <TableToggle label="Show the numbers">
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
                  {formatRs(m.booked)} <span className="text-gray-500">({m.orders})</span>
                </td>
              </tr>
            ))}
          </DataTable>
        </TableToggle>
      </Card>

      <Card title={`Outstanding balances (${revenue.outstanding.count})`}>
        {revenue.outstanding.orders.length === 0 ? (
          <Empty>Every open order is fully paid.</Empty>
        ) : (
          <>
            <DataTable
              caption="Open orders that still owe money"
              head={
                <tr>
                  <th scope="col" className={th}>Order</th>
                  <th scope="col" className={th}>Customer</th>
                  <th scope="col" className={th}>Due</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={thR}>Total</th>
                  <th scope="col" className={thR}>Paid</th>
                  <th scope="col" className={thR}>Balance</th>
                </tr>
              }
            >
              {revenue.outstanding.orders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className={`${td} whitespace-nowrap`}>
                    <Link href={`/owner/orders/${o.id}`} className="font-medium text-teal-700 hover:underline">
                      {o.orderNo}
                    </Link>
                  </td>
                  <td className={td}>
                    {o.customerName} <span className="text-gray-500">{o.customerPhone}</span>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{formatDate(o.dueDate)}</td>
                  <td className={td}>{statusLabel(o.status)}</td>
                  <td className={tdR}>{formatRs(o.total)}</td>
                  <td className={tdR}>{formatRs(o.paid)}</td>
                  <td className={`${tdR} font-medium`}>{formatRs(o.balance)}</td>
                </tr>
              ))}
            </DataTable>
            {revenue.outstanding.count > revenue.outstanding.orders.length && (
              <p className="mt-3 text-xs text-gray-500">
                Showing the {revenue.outstanding.orders.length} soonest due of {revenue.outstanding.count}. The total above
                counts all of them.
              </p>
            )}
          </>
        )}
      </Card>

      {/* ------------------------------------------------------------- Payouts */}
      <Card
        title={`Karigar payouts: ${monthName(month)}`}
        actions={
          <a href={`/api/reports/payouts/export?month=${month}`} className={buttonClass} download>
            Download CSV
          </a>
        }
      >
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="from" value={loadFrom} />
          <input type="hidden" name="to" value={loadTo} />
          <Field label="Month">
            <input type="month" name="month" defaultValue={month} className={fieldClass} />
          </Field>
          <button type="submit" className={buttonClass}>
            Show
          </button>
        </form>

        {payouts.karigars.length === 0 ? (
          <Empty>No pieces were delivered in {monthName(month)}, so no payouts are due.</Empty>
        ) : (
          <>
            <p className="mb-3 text-sm text-gray-700">
              {formatRs(payouts.totals.amount)} earned for {payouts.totals.pieces}{' '}
              {payouts.totals.pieces === 1 ? 'piece' : 'pieces'}; {formatRs(payouts.totals.unpaid)} still to pay.
            </p>
            <PayoutsChart karigars={payouts.karigars} />
            <DataTable
              caption={`Karigar payouts for ${monthName(month)}`}
              head={
                <tr>
                  <th scope="col" className={th}>Karigar</th>
                  <th scope="col" className={thR}>Pieces</th>
                  <th scope="col" className={thR}>Earned</th>
                  <th scope="col" className={thR}>Paid</th>
                  <th scope="col" className={thR}>Unpaid</th>
                </tr>
              }
            >
              {payouts.karigars.map((k) => (
                <tr key={k.karigarId}>
                  <td className={td}>
                    {k.name} <span className="text-gray-500">{k.phone}</span>
                  </td>
                  <td className={tdR}>{k.pieces}</td>
                  <td className={`${tdR} font-medium`}>{formatRs(k.amount)}</td>
                  <td className={tdR}>{formatRs(k.paid)}</td>
                  <td className={tdR}>{formatRs(k.unpaid)}</td>
                </tr>
              ))}
              <tr className="border-t border-gray-200 font-medium">
                <td className={td}>Total</td>
                <td className={tdR}>{payouts.totals.pieces}</td>
                <td className={tdR}>{formatRs(payouts.totals.amount)}</td>
                <td className={tdR}>{formatRs(payouts.totals.paid)}</td>
                <td className={tdR}>{formatRs(payouts.totals.unpaid)}</td>
              </tr>
            </DataTable>
          </>
        )}
      </Card>

      {/* ---------------------------------------------------------- Turnaround */}
      <Card title={`Turnaround per garment: delivered ${formatDate(turnRange.from)} – ${formatDate(turnRange.to)}`}>
        {turnaround.garments.length === 0 ? (
          <Empty>No orders were delivered in the last 90 days.</Empty>
        ) : (
          <>
            <p className="mb-3 text-sm text-gray-700">
              {turnaround.totals.pieces} {turnaround.totals.pieces === 1 ? 'piece' : 'pieces'} delivered, on average{' '}
              {turnaround.totals.avgDaysToDeliver} days after booking; {turnaround.totals.onTimePct}% on or before the due
              date.
            </p>
            <TurnaroundChart garments={turnaround.garments} />
            <DataTable
              caption="Turnaround per garment type"
              head={
                <tr>
                  <th scope="col" className={th}>Garment</th>
                  <th scope="col" className={thR}>Pieces</th>
                  <th scope="col" className={thR}>Days to ready</th>
                  <th scope="col" className={thR}>Days to deliver</th>
                  <th scope="col" className={thR}>On time</th>
                </tr>
              }
            >
              {turnaround.garments.map((g) => (
                <tr key={g.garmentCode}>
                  <td className={td}>{g.garmentName}</td>
                  <td className={tdR}>{g.pieces}</td>
                  <td className={tdR}>{g.avgDaysToReady ?? '–'}</td>
                  <td className={tdR}>{g.avgDaysToDeliver}</td>
                  <td className={tdR}>
                    {g.onTime} ({g.onTimePct}%)
                  </td>
                </tr>
              ))}
            </DataTable>
          </>
        )}
      </Card>

      {/* --------------------------------------------------------- Orders CSV */}
      <Card title="Export orders (CSV)">
        <p className="-mt-2 mb-4 text-sm text-gray-600">
          Every order in the date range with customer, pieces, total, paid and balance. Up to one year at a time.
        </p>
        <form method="get" action="/api/reports/orders/export" className="flex flex-wrap items-end gap-3">
          <Field label="From">
            <input type="date" name="from" defaultValue={addDays(today, -29)} required className={fieldClass} />
          </Field>
          <Field label="To">
            <input type="date" name="to" defaultValue={today} required className={fieldClass} />
          </Field>
          <Field label="By">
            <select name="by" defaultValue="booked" className={fieldClass}>
              <option value="booked">Booking date</option>
              <option value="due">Due date</option>
            </select>
          </Field>
          <button type="submit" className={primaryClass}>
            Download CSV
          </button>
        </form>
      </Card>
    </div>
  );
}
