// Root layout, wraps app in StoreProvider [A]

import type { Metadata, Viewport } from 'next';
import { Gabarito, Hanken_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';
import StoreProvider from '@/store/StoreProvider';
import { getSession } from '@/server/auth/session';
import './globals.css';

// next/font downloads these at build time and serves them from this site.
const gabarito = Gabarito({ subsets: ['latin'], variable: '--font-gabarito', display: 'swap' });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'SilaiBook', template: '%s · SilaiBook' },
  description: 'Darzi order and measurement tracker',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#352a6b',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Read on the server from the httpOnly cookie, so client components know
  // the user from the first render.
  const user = await getSession();

  return (
    <html lang="en" className={`${gabarito.variable} ${hanken.variable}`}>
      <body className="min-h-dvh">
        <StoreProvider user={user}>{children}</StoreProvider>
      </body>
    </html>
  );
}
