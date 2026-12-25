// Customer nav [A]

import type { ReactNode } from 'react';
import AppShell from '@/components/nav/AppShell';
import type { NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [
  { href: '/customer/orders', label: 'My orders', icon: 'shirt' },
  { href: '/customer/measurements', label: 'My measurements', icon: 'tape' },
  { href: '/customer/account', label: 'My account', icon: 'user' },
];

export default async function CustomerLayout({ children }: { children: ReactNode }) {
  await requireSession(['customer']);

  return (
    <AppShell title="Customer" links={LINKS}>
      {children}
    </AppShell>
  );
}
