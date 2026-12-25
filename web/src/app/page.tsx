// Landing page [A]
//
// Logged-in users go straight to their own home; everyone else sees the intro.

import Link from 'next/link';
import { redirect } from 'next/navigation';
import SewingKurta from '@/components/SewingKurta';
import { buttonClass } from '@/components/ui/Button';
import Icon, { type IconName } from '@/components/ui/Icon';
import Logo from '@/components/ui/Logo';
import { getSession } from '@/server/auth/session';
import { ROLE_HOME } from '@/lib/validators/auth';

const STAGES = [
  { title: 'Booked', text: 'Due dates only open on days the shop has room for.' },
  { title: 'Cutting', text: 'The karigar sees the measurements and design photos.' },
  { title: 'Stitching', text: 'One tap moves a piece on, and the shop’s board follows.' },
  { title: 'Ready', text: 'The customer sees it is time to collect.' },
  { title: 'Delivered', text: 'Balance settled, and the karigar’s pay is recorded.' },
];

const PEOPLE: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'home',
    title: 'Shop owners',
    text: 'See what is due today, what is late and who still owes money. Print a slip with a QR code for every order.',
  },
  {
    icon: 'scissors',
    title: 'Karigars',
    text: 'Open your pieces on your phone, with the naap and due date of each one. Mark a piece ready with one tap.',
  },
  {
    icon: 'shirt',
    title: 'Customers',
    text: 'Keep your measurements for next time and check your suit from home, without calling the shop.',
  },
];

export default async function HomePage() {
  const user = await getSession();
  if (user) redirect(ROLE_HOME[user.role]);

  return (
    <div className="overflow-x-clip">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <header className="flex h-20 items-center justify-between">
          <Logo />
          <Link href="/login" className={buttonClass('secondary')}>
            Log in
          </Link>
        </header>

        <main>
          <section className="grid items-center gap-10 pt-8 pb-16 lg:grid-cols-[1.1fr_1fr] lg:pt-14 lg:pb-24">
            <div>
              <h1 className="text-5xl leading-[1.02] font-bold tracking-tight text-brand-900 sm:text-6xl lg:text-7xl">
                Every suit tracked, from cutting to delivery
              </h1>
              <p className="mt-6 max-w-lg text-lg text-gray-600">
                SilaiBook replaces the paper naap register. It keeps your customers’ measurements, books orders within your
                daily capacity, and shows customers when their clothes are ready.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/register" className={buttonClass('primary', 'lg')}>
                  Create customer account
                </Link>
                <Link href="/login" className={buttonClass('secondary', 'lg')}>
                  Log in to see your orders
                </Link>
              </div>
            </div>
            <SewingKurta className="mx-auto w-full max-w-sm lg:max-w-none" />
          </section>

          <section aria-labelledby="stages" className="pb-20">
            <h2 id="stages" className="max-w-xl text-3xl font-semibold text-brand-900 sm:text-4xl">
              One seam from booking to handover
            </h2>
            <ol className="mt-10 grid gap-y-8 lg:grid-cols-5">
              {STAGES.map((s, i) => (
                <li key={s.title} className="relative pl-10 lg:pt-10 lg:pr-6 lg:pl-0">
                  {/* The thread between this stage and the next: down on phones, across on larger screens */}
                  {i < STAGES.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-3 -bottom-11 left-2.5 border-l-3 border-dashed border-thread-400 lg:top-2.5 lg:right-0 lg:bottom-auto lg:left-3 lg:border-t-3 lg:border-l-0"
                    />
                  )}
                  {/* A shirt button */}
                  <svg viewBox="0 0 24 24" className="absolute top-0.5 left-0 size-6" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" className="fill-brand-700" />
                    <g className="fill-white">
                      <circle cx="9" cy="9" r="1.7" />
                      <circle cx="15" cy="9" r="1.7" />
                      <circle cx="9" cy="15" r="1.7" />
                      <circle cx="15" cy="15" r="1.7" />
                    </g>
                  </svg>
                  <h3 className="text-xl font-semibold text-brand-900">{s.title}</h3>
                  <p className="mt-1 text-gray-600">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>
        </main>
      </div>

      <section aria-label="Who it is for" className="bg-brand-800 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-3">
          {PEOPLE.map((p) => (
            <div key={p.title}>
              <Icon name={p.icon} className="size-8 text-tape-400" />
              <h2 className="mt-4 text-2xl font-semibold">{p.title}</h2>
              <p className="mt-2 max-w-sm text-brand-100">{p.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
