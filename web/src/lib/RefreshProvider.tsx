// Runs router.refresh() for useRefresh() [C]

'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { RefreshContext } from '@/lib/useRefresh';
import { useShownTransition } from '@/lib/useShownTransition';

export default function RefreshProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useShownTransition();
  const [last, setLast] = useState(0);
  const count = useRef(0);

  const start = useCallback(() => {
    count.current += 1;
    setLast(count.current);
    startTransition(() => router.refresh());
    return count.current;
  }, [router, startTransition]);

  const running = pending ? last : null;
  const value = useMemo(() => ({ running, start }), [running, start]);
  return <RefreshContext value={value}>{children}</RefreshContext>;
}
