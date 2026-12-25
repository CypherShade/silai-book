// Shop settings: capacity, garment types, prices, closed dates [A]
//
// Server Component: reads through the shop service directly (no API call).
// The forms inside are Client Components that save through /api and then
// call router.refresh() to re-run this page.

import type { Metadata } from 'next';
import PasswordPanel from '@/components/auth/PasswordPanel';
import Card from '@/components/ui/Card';
import ShopForm from '@/components/settings/ShopForm';
import GarmentRatesTable from '@/components/settings/GarmentRatesTable';
import ClosedDatesPanel from '@/components/settings/ClosedDatesPanel';
import { AppError } from '@/server/http/AppError';
import { getShop, getShopToday, listGarmentTypes, listUpcomingClosedDates } from '@/server/services/shop';

export const metadata: Metadata = { title: 'Shop settings' };

async function getShopOrNull() {
  try {
    return await getShop();
  } catch (err) {
    if (err instanceof AppError && err.status === 404) return null;
    throw err;
  }
}

export default async function SettingsPage() {
  const [shop, garmentTypes, closedDates, today] = await Promise.all([
    getShopOrNull(),
    listGarmentTypes({ forOwner: true }),
    listUpcomingClosedDates(),
    getShopToday(),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-4xl text-gray-900">Shop settings</h1>

      <Card title="Shop">
        <ShopForm shop={shop} />
      </Card>

      <Card title="Garment types and rates">
        <p className="-mt-2 mb-4 text-sm text-gray-600">
          New orders use these prices. Orders already booked keep the price they were booked at.
        </p>
        <GarmentRatesTable garmentTypes={garmentTypes} />
      </Card>

      <Card title="Closed dates">
        <p className="-mt-2 mb-4 text-sm text-gray-600">
          No orders can be due on a closed date. Use it for Eid, holidays, or the pre-Eid booking band.
        </p>
        <ClosedDatesPanel closedDates={closedDates} today={today} />
      </Card>

      <PasswordPanel />
    </div>
  );
}
