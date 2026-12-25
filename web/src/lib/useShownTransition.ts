// useShownTransition [C]
//
//   const [pending, startTransition] = useShownTransition();
//   startTransition(() => router.replace('/owner/customers?q=ali'));
//
// useTransition() for router.refresh() and router.replace() on the same page.
// In the production build, a page inside a loading.tsx boundary sometimes keeps
// the old data on screen: the fresh page has arrived, but React does not try to
// show it until something else renders. So while the transition is running, the
// component that uses this hook renders again a few times a second.

'use client';

import { useEffect, useState, useTransition, type TransitionStartFunction } from 'react';

const NUDGE_MS = 250;

export function useShownTransition(): [boolean, TransitionStartFunction] {
  const [pending, startTransition] = useTransition();
  const [, nudge] = useState(0);

  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => nudge((n) => n + 1), NUDGE_MS);
    return () => clearInterval(timer);
  }, [pending]);

  return [pending, startTransition];
}
