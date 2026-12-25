// Karigar nav [A]

import type { ReactNode } from 'react';
import Sidebar, { type NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [{ href: '/karigar/pieces', label: 'My pieces', icon: 'scissors' }];

export default async function KarigarLayout({ children }: { children: ReactNode }) {
  await requireSession(['karigar']);

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar title="Karigar" links={LINKS} />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-10 md:p-8">{children}</main>
    </div>
  );
}
