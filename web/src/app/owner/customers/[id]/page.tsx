// Customer detail: profiles, order history, balance [B]
//
// Server Component: one call to getCustomerDetail() loads the customer, their
// orders with paid and balance per order, the totals and their measurement
// profiles. The edit form inside is a Client Component that saves through
// PUT /api/customers/:id and then calls router.refresh() to re-run this page.
// The measurement section loads the full profiles (values and history) and the
// active garment types, and saves through /api/customers/:id/profiles and
// PUT /api/profiles/:id.

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import StatTile from '@/components/ui/StatTile';
import StatusBadge from '@/components/orders/StatusBadge';
import CustomerForm from '@/components/customers/CustomerForm';
import CustomerLogin from '@/components/customers/CustomerLogin';
import MeasurementProfiles from '@/components/measurements/MeasurementProfiles';
import { AppError } from '@/server/http/AppError';
import { getCustomerDetail } from '@/server/services/customers';
import { listProfiles } from '@/server/services/profiles';
import { listGarmentTypes } from '@/server/services/shop';
import { customerIdSchema } from '@/lib/validators/customer';
import { formatDate, formatRs } from '@/lib/format';
import { buttonClass } from '@/components/ui/Button';

export const metadata: Metadata = { title: 'Customer' };

async function loadCustomer(rawId: string) {
  const id = customerIdSchema.safeParse(rawId);
  if (!id.success) notFound();
  try {
    const [customer, profiles] = await Promise.all([getCustomerDetail(id.data), listProfiles(id.data)]);
    return { customer, profiles };
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
}

export default async function OwnerCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ customer: c, profiles }, garmentTypes] = await Promise.all([
    loadCustomer(id),
    listGarmentTypes({ forOwner: false }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/owner/customers" className="-ml-1 inline-flex h-9 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
        <Icon name="left" className="size-4" />
        All customers
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl text-gray-900">
            {c.name}
            {c.isWalkIn && (
              <span className="ml-2 align-middle rounded-full bg-gray-100 px-2.5 font-sans tracking-normal py-0.5 text-xs font-normal text-gray-600">
                Walk-in
              </span>
            )}
          </h1>
          <p className="text-sm text-gray-600">
            {c.phone}, customer since {formatDate(c.createdAt.slice(0, 10))}
            {!c.isActive && ', account disabled'}
          </p>
        </div>
        <Link
          href={`/owner/orders/new?customer=${c.id}`}
          className={buttonClass()}
        >
          New order
        </Link>
      </header>

      <section aria-label="Totals" className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
        <StatTile label="Orders" value={c.orderCount.toLocaleString('en-PK')} />
        <StatTile label="Total spent" value={formatRs(c.totalSpent)} />
        <StatTile label="Balance due" value={formatRs(c.balanceDue)} attention={c.balanceDue > 0} />
      </section>

      {c.isActive && <CustomerLogin customerId={c.id} name={c.name} phone={c.phone} hasLogin={!c.isWalkIn} />}

      <Card title="Details">
        <CustomerForm customer={c} />
      </Card>

      <Card title={`Order history (${c.orderCount})`}>
        {c.orders.length === 0 ? (
          <p className="text-sm text-gray-600">No orders yet.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 text-sm text-gray-600">
                <tr>
                  <th scope="col" className="px-3 py-2 sm:px-5 font-medium">Order</th>
                  <th scope="col" className="hidden px-3 py-2 sm:px-5 font-medium sm:table-cell">Booked</th>
                  <th scope="col" className="px-3 py-2 sm:px-5 font-medium">Due</th>
                  <th scope="col" className="px-3 py-2 sm:px-5 font-medium">Status</th>
                  <th scope="col" className="hidden px-3 py-2 sm:px-5 text-right font-medium sm:table-cell">Total</th>
                  <th scope="col" className="hidden px-3 py-2 sm:px-5 text-right font-medium sm:table-cell">Paid</th>
                  <th scope="col" className="px-3 py-2 sm:px-5 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {c.orders.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-brand-50">
                    <td className="px-3 py-3 sm:px-5">
                      <Link href={`/owner/orders/${o.id}`} className="font-medium text-brand-700 hover:underline">
                        {o.orderNo}
                      </Link>
                      <span className="ml-1 text-xs text-gray-600">
                        {o.pieces} {o.pieces === 1 ? 'piece' : 'pieces'}
                      </span>
                      {/* Phones: the hidden columns' values, under the order number */}
                      <span className="mt-0.5 block text-xs text-gray-600 sm:hidden">
                        Booked {formatDate(o.bookedOn)}, {formatRs(o.paid)} of {formatRs(o.total)} paid
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 sm:px-5 text-gray-700 sm:table-cell">{formatDate(o.bookedOn)}</td>
                    <td className="px-3 py-3 sm:px-5 text-gray-700">{formatDate(o.dueDate)}</td>
                    <td className="px-3 py-3 sm:px-5 text-gray-700"><StatusBadge status={o.status} /></td>
                    <td className="hidden px-3 py-3 sm:px-5 text-right tabular-nums text-gray-700 sm:table-cell">{formatRs(o.total)}</td>
                    <td className="hidden px-3 py-3 sm:px-5 text-right tabular-nums text-gray-700 sm:table-cell">{formatRs(o.paid)}</td>
                    <td className={`px-3 py-3 sm:px-5 text-right tabular-nums ${o.balance > 0 ? 'font-medium text-gray-900' : 'text-gray-600'}`}>
                      {o.balance > 0 ? formatRs(o.balance) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {c.orderCount > c.orders.length && (
          <p className="mt-3 text-xs text-gray-600">Showing the latest {c.orders.length} orders.</p>
        )}
      </Card>

      <Card title={`Measurement profiles (${c.profiles.length})`}>
        <MeasurementProfiles
          customerId={c.id}
          profiles={profiles}
          garmentTypes={garmentTypes.map(({ code, name, fieldDefinitions }) => ({ code, name, fieldDefinitions }))}
        />
      </Card>
    </div>
  );
}
