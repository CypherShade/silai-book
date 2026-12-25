// Login and register: a button rolling along a measuring tape, the form beside it [A]
//
// On larger screens the page fills the window and scrolls inside itself (see
// .auth-page in globals.css). Browser extensions add their own boxes to pages
// with form fields; this way they can't leave empty space under the page.

import Link from 'next/link';
import type { ReactNode } from 'react';
import css from '@/app/landing.module.css';
import RollingButton from '@/components/auth/RollingButton';
import Icon from '@/components/ui/Icon';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page min-h-svh bg-linen-light text-plum-950 lg:fixed lg:inset-0 lg:grid lg:overflow-y-auto lg:grid-cols-[1.6fr_1fr]">
      <div className="relative isolate h-64 overflow-hidden bg-plum bg-[radial-gradient(90%_70%_at_10%_115%,#f07f2d66,transparent),linear-gradient(200deg,#8d7a9a,#6a5876_55%,#4f4159)] text-linen-light sm:h-96 lg:sticky lg:top-0 lg:h-svh">
        <RollingButton className="absolute top-7 -left-[6%] w-[112%] sm:-top-6 lg:top-1/2 lg:-translate-y-[56%]" />
        <Link
          href="/"
          className={`${css.wordmark} absolute top-5 left-5 text-[2.75rem] leading-none focus-visible:outline-offset-8 focus-visible:outline-linen-light sm:left-10 sm:text-6xl lg:top-10 lg:left-14 lg:text-[clamp(3.5rem,min(5.2vw,10svh),6rem)]`}
        >
          SilaiBook
        </Link>
        <p className={`${css.display} absolute bottom-12 left-14 hidden text-[clamp(2.25rem,min(3.6vw,7svh),4rem)] leading-[1.08] lg:block`}>
          Cut to fit,
          <span className="block text-ember-light">ready on time</span>
        </p>
      </div>

      <main className="relative flex flex-col justify-center px-6 pt-10 pb-14 sm:px-10 lg:pt-20 lg:pb-8">
        <Link
          href="/"
          aria-label="Back to the home page"
          className="absolute top-8 right-10 hidden size-11 items-center justify-center rounded-full bg-plum-950 text-linen-light transition-colors hover:bg-plum lg:flex"
        >
          <Icon name="close" className="size-4" />
        </Link>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
