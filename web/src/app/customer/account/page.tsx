// The customer's own account: a sewn-in name label, and change password [A]
//
// Server Component. The name and phone are read-only: the shop finds the
// customer by them, so only the owner changes them.

import type { Metadata } from 'next';
import PasswordPanel from '@/components/auth/PasswordPanel';
import { requireSession } from '@/server/auth/session';
import { findActiveUser } from '@/server/services/auth';

export const metadata: Metadata = { title: 'My account' };

export default async function CustomerAccountPage() {
  const session = await requireSession(['customer']);
  const user = await findActiveUser(session.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-4xl text-gray-900">My account</h1>

      {/* Like the label a darzi sews inside the collar */}
      <section aria-label="Your details" className="rounded-3xl bg-apricot p-3">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 rounded-2xl border-2 border-dashed border-tape-500 px-5 py-6 sm:px-8">
          <div className="min-w-0">
            <p className="text-sm text-tape-800">Stitched for</p>
            <p className="font-display text-4xl break-words text-gray-900">{user?.name ?? session.name}</p>
          </div>
          <div>
            <p className="text-sm text-tape-800">You log in with</p>
            <p className="font-display text-2xl text-gray-900 lining-nums tabular-nums">{user?.phone}</p>
          </div>
        </div>
        <p className="px-3 pt-3 pb-1 text-sm text-tape-900">New number or wrong name? Tell the shop and they will change it.</p>
      </section>

      <PasswordPanel />
    </div>
  );
}
