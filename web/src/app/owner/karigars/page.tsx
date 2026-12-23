// Karigar accounts [C]
//
// Server Component: reads through the karigars service directly. The forms
// and buttons are Client Components that call /api/karigars and then
// router.refresh(), which runs this page again.

import type { Metadata } from 'next';
import Card from '@/components/ui/Card';
import KarigarForm from '@/components/karigars/KarigarForm';
import KarigarRow from '@/components/karigars/KarigarRow';
import { listKarigars } from '@/server/services/karigars';

export const metadata: Metadata = { title: 'Karigars' };

export default async function OwnerKarigarsPage() {
  const karigars = await listKarigars();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Karigars</h1>

      <Card title="Add karigar">
        <p className="-mt-2 mb-4 text-sm text-gray-600">
          The karigar logs in with this phone and password to see their pieces.
        </p>
        <KarigarForm />
      </Card>

      <Card title={`All karigars (${karigars.length})`}>
        {karigars.length === 0 ? (
          <p className="text-sm text-gray-600">No karigars yet.</p>
        ) : (
          <ul className="-my-4 divide-y divide-gray-100">
            {karigars.map((k) => (
              <KarigarRow key={k.id} karigar={k} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
