// Customer nav [A]

import type { ReactNode } from 'react';
import Sidebar, { type NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [
  { href: '/customer/orders', label: 'My orders', icon: 'shirt' },
  { href: '/customer/measurements', label: 'My measurements', icon: 'tape' },
];

export default async function CustomerLayout({ children }: { children: ReactNode }) {
  await requireSession(['customer']);

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar title="Customer" links={LINKS} />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:p-8">{children}</main>
    </div>
  );
}
