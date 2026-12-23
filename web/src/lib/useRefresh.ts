// useRefresh [C]
//
//   const { refresh, refreshing } = useRefresh();
//
// router.refresh() runs the Server Component page again, but it doesn't say
// when the new data has arrived. Inside a transition React tells us:
// `refreshing` stays true until the fresh page is on screen. Buttons use it to
// stay busy, so nobody clicks "Start cutting" twice on old data.

'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function useRefresh() {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  return { refreshing, refresh: () => startTransition(() => router.refresh()) };
}
