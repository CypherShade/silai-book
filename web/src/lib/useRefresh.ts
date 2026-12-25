// useRefresh [C]
//
//   const { refresh, refreshing } = useRefresh();
//
// router.refresh() runs the Server Component page again, but it doesn't say
// when the new data has arrived. <RefreshProvider> (root layout) runs it inside
// a transition, and `refreshing` stays true until the fresh page is on screen.
// Buttons use it to stay busy, so nobody clicks "Start cutting" twice on old data.

'use client';

import { createContext, useContext, useState } from 'react';

export interface RefreshState {
  /** The refresh that is running, or null. */
  running: number | null;
  /** Starts a refresh and returns its number. */
  start: () => number;
}

export const RefreshContext = createContext<RefreshState | null>(null);

export function useRefresh() {
  const state = useContext(RefreshContext);
  if (!state) throw new Error('useRefresh needs <RefreshProvider> above it');
  const [mine, setMine] = useState<number | null>(null);
  return {
    // Only the component that asked shows it is busy, not every button on the page.
    refreshing: mine !== null && mine === state.running,
    refresh: () => setMine(state.start()),
  };
}
