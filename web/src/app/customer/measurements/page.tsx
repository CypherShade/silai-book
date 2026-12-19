// My measurement profiles [B]
//
// Server Component: the logged-in customer's own profiles (values and history)
// and the active garment types. The list and form are Client Components that
// save through /api/customers/:id/profiles and PUT /api/profiles/:id with the
// customer's own id; the API refuses any other customer's id (403).

import type { Metadata } from 'next';
import Card from '@/components/ui/Card';
import MeasurementProfiles from '@/components/measurements/MeasurementProfiles';
import { requireSession } from '@/server/auth/session';
import { listProfiles } from '@/server/services/profiles';
import { listGarmentTypes } from '@/server/services/shop';

export const metadata: Metadata = { title: 'My measurements' };

export default async function CustomerMeasurementsPage() {
  const user = await requireSession(['customer']);
  const [profiles, garmentTypes] = await Promise.all([
    listProfiles(user.id),
    listGarmentTypes({ forOwner: false }),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900">My measurements</h1>
        <p className="mt-1 text-sm text-gray-600">
          The shop uses these for your next order. Re-measuring keeps your old measurements in the history.
        </p>
      </header>
      <Card>
        <MeasurementProfiles
          customerId={user.id}
          profiles={profiles}
          garmentTypes={garmentTypes.map(({ code, name, fieldDefinitions }) => ({ code, name, fieldDefinitions }))}
          emptyText="No measurements yet. The shop adds them when you visit, or you can add your own."
        />
      </Card>
    </div>
  );
}
