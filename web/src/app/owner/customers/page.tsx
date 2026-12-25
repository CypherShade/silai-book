// Customer search + walk-in customers [B]
//
// Server Component: reads through the customers service directly (no API call,
// no loading spinner, the database is never exposed to the browser).
// CustomerSearch (Client Component) changes ?q= as the owner types, which
// re-runs this page on the server with the new search.
//
// People who owe money come first. The boxes on top are links that show one
// group only: ?show=owing or ?show=settled.

import type { Metadata } from 'next';
import Link from 'next/link';
import CustomerSearch from '@/components/customers/CustomerSearch';
import CustomerForm from '@/components/customers/CustomerForm';
import { buttonClass } from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Initials from '@/components/ui/Initials';
import SummaryBox from '@/components/ui/SummaryBox';
import { customerSearchSchema, type CustomerGroup, type CustomerListItem } from '@/lib/validators/customer';
import { getCustomerGroups } from '@/server/services/customers';
import { formatRs } from '@/lib/format';

export const metadata: Metadata = { title: 'Customers' };

const orders = (n: number) => (n === 0 ? 'no orders yet' : `${n} ${n === 1 ? 'order' : 'orders'}`);

function CustomerRow({ customer: c }: { customer: CustomerListItem }) {
  const owes = c.balanceDue > 0;
  return (
    // The whole row opens the customer: the name's link is stretched over it.
    <li className="relative flex min-h-13.5 items-center gap-3 px-5 py-2 transition-colors hover:bg-brand-50">
      <Initials name={c.name} className={`size-9 text-xs ${owes ? 'bg-apricot text-tape-900' : 'bg-lilac text-brand-800'}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            href={`/owner/customers/${c.id}`}
            title={`Open ${c.name}`}
            className="truncate text-sm font-semibold text-gray-900 after:absolute after:inset-0"
          >
            {c.name}
          </Link>
          {c.isWalkIn && <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs whitespace-nowrap text-gray-700">Walk-in</span>}
        </div>
        <p className="text-xs text-gray-600">
          <span className="tabular-nums">{c.phone}</span>
          <span className={owes ? 'lg:hidden' : ''}>, {orders(c.orderCount)}</span>
        </p>
      </div>
      {owes && <p className="w-20 text-sm text-gray-700 max-lg:hidden">{orders(c.orderCount)}</p>}
      {owes && <p className="min-w-20 text-right text-sm font-bold whitespace-nowrap tabular-nums text-tape-700">{formatRs(c.balanceDue)}</p>}
      <Link
        href={`/owner/orders/new?customer=${c.id}`}
        aria-label={`New order for ${c.name}`}
        className={`${buttonClass('secondary', 'sm')} relative z-10 px-3! max-sm:hidden`}
      >
        <Icon name="plus" className="size-4" />
        Order
      </Link>
      <Icon name="right" className="size-4 text-gray-500" />
    </li>
  );
}

function GroupCard({ title, order, look, group }: { title: string; order: string; look: string; group: CustomerGroup }) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-3xl bg-white">
      <header className={`flex min-h-14 items-center justify-between gap-3 px-5 ${look}`}>
        <h2 className="font-sans text-base font-semibold tracking-normal">
          {title} ({group.count})
        </h2>
        <p className="text-xs">{order}</p>
      </header>
      {group.customers.length === 0 ? (
        <p className="px-5 py-6 text-sm text-gray-600">Nobody here.</p>
      ) : (
        <ul className="divide-y divide-gray-100 py-1">
          {group.customers.map((c) => (
            <CustomerRow key={c.id} customer={c} />
          ))}
        </ul>
      )}
      {group.count > group.customers.length && (
        <p className="border-t border-gray-100 px-5 py-3 text-xs text-gray-600">
          Showing the first {group.customers.length}. Type more of the name or number to narrow it down.
        </p>
      )}
    </section>
  );
}

export default async function OwnerCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; show?: string | string[] }>;
}) {
  const { q: raw, show } = await searchParams;
  const q = customerSearchSchema.parse(Array.isArray(raw) ? raw[0] : (raw ?? ''));
  const { owing, settled } = await getCustomerGroups(q);
  const all = owing.count + settled.count;
  const only = show === 'owing' || show === 'settled' ? show : null;

  const link = (group?: 'owing' | 'settled') => {
    const params = new URLSearchParams({ ...(q && { q }), ...(group && { show: group }) });
    return params.size > 0 ? `/owner/customers?${params}` : '/owner/customers';
  };

  const owingCard = <GroupCard title="Owe you money" order="Biggest balance first" look="bg-tape-400 text-brand-900" group={owing} />;
  const settledCard = <GroupCard title="Nothing to pay" order="Newest first" look="bg-lilac text-brand-900" group={settled} />;

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="text-4xl text-gray-900">Customers</h1>
          {q && <p className="text-sm text-gray-700">Results for “{q}”</p>}
        </div>
        <div className="w-full sm:w-105">
          <CustomerSearch defaultQuery={q} />
        </div>
      </header>

      <nav aria-label="Show customers" className="grid gap-4 md:grid-cols-3">
        <SummaryBox
          href={link('owing')}
          active={only === 'owing'}
          value={String(owing.count)}
          label="Owe you money"
          hint={owing.count > 0 ? `${formatRs(owing.total)} to collect` : 'Nothing to collect'}
          look="orange"
        />
        <SummaryBox
          href={link('settled')}
          active={only === 'settled'}
          value={String(settled.count)}
          label="Nothing to pay"
          hint="Paid, or no orders yet"
          look="cream"
        />
        <SummaryBox href={link()} active={only === null} value={String(all)} label={q ? 'All results' : 'All customers'} hint="Show everyone" look="purple" />
      </nav>

      <div className="grid items-start gap-4 xl:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0">
          {all === 0 ? (
            <p className="rounded-3xl bg-white px-5 py-10 text-center text-sm text-gray-600">
              {q ? 'No customer matches this search.' : 'No customers yet.'}
            </p>
          ) : only === 'settled' ? (
            settledCard
          ) : (
            owingCard
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <section className="rounded-3xl bg-brand-900 p-5 text-white [&_a]:text-white [&_label]:text-white [&_p]:text-blush">
            <h2 className="text-xl">Add walk-in customer</h2>
            <p className="mt-1 mb-3 text-xs text-brand-200!">
              Name and phone only. The customer can get a login later with the same number.
            </p>
            <CustomerForm />
          </section>
          {all > 0 && only === null && settledCard}
        </div>
      </div>
    </div>
  );
}
