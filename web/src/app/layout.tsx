// Root layout, wraps app in StoreProvider [A]

import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import StoreProvider from '@/store/StoreProvider';
import { getSession } from '@/server/auth/session';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SilaiBook', template: '%s · SilaiBook' },
  description: 'Darzi order and measurement tracker',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f766e',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Read on the server from the httpOnly cookie, so client components know
  // the user from the first render.
  const user = await getSession();

  return (
    <html lang="en">
      <body className="min-h-dvh">
        <StoreProvider user={user}>{children}</StoreProvider>
      </body>
    </html>
  );
}
