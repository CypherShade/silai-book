// The frame around the karigar's pages [A]
//
// The karigar has one page, so there is no menu: the page puts its own work
// list in the left column (see components/karigars/MyWork.tsx).

import type { ReactNode } from 'react';
import { requireSession } from '@/server/auth/session';

export default async function KarigarLayout({ children }: { children: ReactNode }) {
  await requireSession(['karigar']);

  return (
    <div className="min-h-dvh lg:bg-brand-500 lg:p-4">
      <div className="min-h-dvh bg-page lg:flex lg:min-h-[calc(100dvh-2rem)] lg:overflow-clip lg:rounded-[2rem]">{children}</div>
    </div>
  );
}
