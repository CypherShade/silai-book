// Customer search + walk-in customers [B]
//
// Server Component: reads through the customers service directly (no API call,
// no loading spinner, the database is never exposed to the browser).
// CustomerSearch (Client Component) changes ?q= as the owner types, which
// re-runs this page on the server with the new search.

import type { Metadata } from 'next';
import Link from 'next/link';
import Card from '@/components/ui/Card';
import CustomerSearch from '@/components/customers/CustomerSearch';
import CustomerForm from '@/components/customers/CustomerForm';
import { customerSearchSchema } from '@/lib/validators/customer';
import { searchCustomers } from '@/server/services/customers';
import { formatRs } from '@/lib/format';

export const metadata: Metadata = { title: 'Customers' };

export default async function OwnerCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q: raw } = await searchParams;
  const q = customerSearchSchema.parse(Array.isArray(raw) ? raw[0] : (raw ?? ''));
  const customers = await searchCustomers(q);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-4xl text-gray-900">Customers</h1>

      <Card title={q ? `Results for “${q}”` : 'Newest customers'}>
        <div className="mb-4">
          <CustomerSearch defaultQuery={q} />
        </div>

        {customers.length === 0 ? (
          <p className="text-sm text-gray-600">{q ? 'No customer matches this search.' : 'No customers yet.'}</p>
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 text-sm text-gray-600">
                <tr>
                  <th scope="col" className="px-3 py-2 sm:px-5 font-medium">Name</th>
                  <th scope="col" className="hidden px-3 py-2 sm:px-5 font-medium sm:table-cell">Phone</th>
                  <th scope="col" className="px-3 py-2 sm:px-5 text-right font-medium">Orders</th>
                  <th scope="col" className="px-3 py-2 sm:px-5 text-right font-medium">Balance due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-brand-50">
                    <td className="px-3 py-3 sm:px-5">
                      <Link href={`/owner/customers/${c.id}`} className="font-medium text-brand-700 hover:underline">
                        {c.name}
                      </Link>
                      {c.isWalkIn && (
                        <span className="ml-2 rounded-full bg-gray-100 px-2.5 font-sans tracking-normal py-0.5 text-xs text-gray-700">Walk-in</span>
                      )}
                      {/* Phones: the phone column is hidden, so it goes under the name */}
                      <span className="mt-0.5 block text-xs tabular-nums text-gray-600 sm:hidden">{c.phone}</span>
                    </td>
                    <td className="hidden px-3 py-3 sm:px-5 tabular-nums text-gray-700 sm:table-cell">{c.phone}</td>
                    <td className="px-3 py-3 sm:px-5 text-right tabular-nums text-gray-700">{c.orderCount}</td>
                    <td className={`px-3 py-3 sm:px-5 text-right tabular-nums ${c.balanceDue > 0 ? 'font-medium text-gray-900' : 'text-gray-600'}`}>
                      {c.balanceDue > 0 ? formatRs(c.balanceDue) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {customers.length === 50 && (
          <p className="mt-3 text-xs text-gray-600">Showing the first 50. Type more of the name or number to narrow it down.</p>
        )}
      </Card>

      <Card title="Add walk-in customer">
        <p className="-mt-2 mb-4 text-sm text-gray-600">
          Name and phone only. The customer can get a login later with the same number.
        </p>
        <CustomerForm />
      </Card>
    </div>
  );
}
