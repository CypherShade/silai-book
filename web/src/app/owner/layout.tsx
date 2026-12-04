// Owner nav (all links pre-made) [A]

import type { ReactNode } from 'react';
import Sidebar, { type NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [
  { href: '/owner', label: 'Dashboard' },
  { href: '/owner/board', label: 'Board' },
  { href: '/owner/orders/new', label: 'New order' },
  { href: '/owner/customers', label: 'Customers' },
  { href: '/owner/karigars', label: 'Karigars' },
  { href: '/owner/reports', label: 'Reports' },
  { href: '/owner/settings', label: 'Settings' },
];

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  // middleware.ts already guards /owner; this is the second line of defence.
  await requireSession(['owner']);

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar title="Owner" links={LINKS} />
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
