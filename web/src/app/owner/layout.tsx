// Owner nav (all links pre-made) [A]

import type { ReactNode } from 'react';
import Sidebar, { type NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [
  { href: '/owner', label: 'Dashboard', icon: 'home' },
  { href: '/owner/board', label: 'Board', icon: 'board' },
  { href: '/owner/orders/new', label: 'New order', icon: 'plus', phone: 'main' },
  { href: '/owner/customers', label: 'Customers', icon: 'users' },
  { href: '/owner/karigars', label: 'Karigars', icon: 'scissors', phone: 'more' },
  { href: '/owner/reports', label: 'Reports', icon: 'chart', phone: 'more' },
  { href: '/owner/settings', label: 'Settings', icon: 'settings', phone: 'more' },
];

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  // middleware.ts already guards /owner; this is the second line of defence.
  await requireSession(['owner']);

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar title="Owner" links={LINKS} />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:p-8">{children}</main>
    </div>
  );
}
