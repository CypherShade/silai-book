// Karigar nav [A]

import type { ReactNode } from 'react';
import AppShell from '@/components/nav/AppShell';
import type { NavLink } from '@/components/nav/Sidebar';
import { requireSession } from '@/server/auth/session';

const LINKS: NavLink[] = [{ href: '/karigar/pieces', label: 'My pieces', icon: 'scissors' }];

export default async function KarigarLayout({ children }: { children: ReactNode }) {
  await requireSession(['karigar']);

  return (
    <AppShell title="Karigar" links={LINKS}>
      {children}
    </AppShell>
  );
}
