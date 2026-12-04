// Customer nav [A]

import type { ReactNode } from 'react';
import Sidebar, { type NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [
  { href: '/customer/orders', label: 'My orders' },
  { href: '/customer/measurements', label: 'My measurements' },
];

export default async function CustomerLayout({ children }: { children: ReactNode }) {
  await requireSession(['customer']);

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar title="Customer" links={LINKS} />
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
