// New order booking [B]
//
// Server Component: loads the active garment types (with prices), today's
// date in the shop's time zone and this month's capacity straight from the
// services. /owner/orders/new?customer=12 (the "New order" button on a
// customer page) also pre-picks that customer and their measurement profiles.
// The form itself is a Client Component that books through POST /api/orders
// with an Idempotency-Key.

import type { Metadata } from 'next';
import Link from 'next/link';
import NewOrderForm from '@/components/booking/NewOrderForm';
import { AppError } from '@/server/http/AppError';
import { getCapacity } from '@/server/services/booking';
import { getCustomer } from '@/server/services/customers';
import { listProfiles } from '@/server/services/profiles';
import { listGarmentTypes } from '@/server/services/shop';
import { customerIdSchema, type Customer } from '@/lib/validators/customer';
import type { MeasurementProfile } from '@/lib/validators/garments';
import { monthRange } from '@/lib/validators/order';
import { shopToday } from '@/lib/validators/reports';

export const metadata: Metadata = { title: 'New order' };

async function loadCustomer(raw: string | undefined): Promise<{ customer: Customer | null; profiles: MeasurementProfile[] }> {
  const id = customerIdSchema.safeParse(raw);
  if (!raw || !id.success) return { customer: null, profiles: [] };
  try {
    const [customer, profiles] = await Promise.all([getCustomer(id.data), listProfiles(id.data)]);
    return { customer, profiles };
  } catch (err) {
    // A stale link to a removed customer: just open the empty form.
    if (err instanceof AppError && err.status === 404) return { customer: null, profiles: [] };
    throw err;
  }
}

export default async function OwnerOrdersNewPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const { customer: customerParam } = await searchParams;
  const today = shopToday(); // worked out here, so no extra trip to the database
  const { from, to } = monthRange(today.slice(0, 7));
  const [garmentTypes, capacity, { customer, profiles }] = await Promise.all([
    listGarmentTypes({ forOwner: false }),
    getCapacity(from, to),
    loadCustomer(customerParam),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900">New order</h1>
        <p className="text-sm text-gray-600">
          Pick the customer and pieces, then a due date the shop has room for. The day&apos;s capacity is checked again
          when you book.
        </p>
      </header>

      {garmentTypes.length === 0 ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          No garment types are switched on.{' '}
          <Link href="/owner/settings" className="font-medium underline">
            Add them in Settings
          </Link>{' '}
          first.
        </p>
      ) : (
        <NewOrderForm
          garmentTypes={garmentTypes.map(({ code, name, customerPrice }) => ({ code, name, customerPrice }))}
          today={today}
          initialCapacity={capacity}
          initialCustomer={customer}
          initialProfiles={profiles}
        />
      )}
    </div>
  );
}
