// Owner nav (all links pre-made) [A]

import type { ReactNode } from 'react';
import AppShell from '@/components/nav/AppShell';
import type { NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [
  { href: '/owner', label: 'Today', icon: 'home' },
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
    <AppShell title="Owner" links={LINKS}>
      {children}
    </AppShell>
  );
}
