// Redux StoreProvider (Client Component) [A]
'use client';

import { useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { makeStore } from '@/store';
import { setUser, type AuthUser } from '@/store/authSlice';

export default function StoreProvider({ user, children }: { user: AuthUser | null; children: ReactNode }) {
  // Created once per tab and preloaded with the user the server read from the cookie.
  const [store] = useState(() => {
    const s = makeStore();
    s.dispatch(setUser(user));
    return s;
  });
  return <Provider store={store}>{children}</Provider>;
}
