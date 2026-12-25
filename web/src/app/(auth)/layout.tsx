// Login and register: the form, with the sewing picture beside it on larger screens [A]

import Link from 'next/link';
import type { ReactNode } from 'react';
import SewingKurta from '@/components/SewingKurta';
import Logo from '@/components/ui/Logo';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <main className="mx-auto flex w-full max-w-md flex-col px-6 py-8">
        <Link href="/" aria-label="SilaiBook home" className="self-start">
          <Logo />
        </Link>
        <div className="flex flex-1 flex-col justify-center py-10">{children}</div>
      </main>
      <aside className="hidden items-center justify-center bg-brand-800 p-12 lg:flex">
        <SewingKurta onDark className="w-full max-w-md" />
      </aside>
    </div>
  );
}
