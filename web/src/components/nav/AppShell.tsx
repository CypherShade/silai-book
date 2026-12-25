// The frame around every logged-in page
//
//   <AppShell title="Owner" links={LINKS}>{children}</AppShell>
//
// Larger screens: one big linen panel on the plum wall, with the menu inside
// it. Phones: the page itself, with the tabs at the bottom.

import type { ReactNode } from 'react';
import Sidebar, { type NavLink } from '@/components/nav/Sidebar';

export default function AppShell({ title, links, children }: { title: string; links: NavLink[]; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:bg-brand-500 md:p-4">
      <div className="min-h-dvh bg-page md:flex md:min-h-[calc(100dvh-2rem)] md:overflow-clip md:rounded-[2rem]">
        <Sidebar title={title} links={links} />
        <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-7 md:py-8 lg:px-9">{children}</main>
      </div>
    </div>
  );
}
