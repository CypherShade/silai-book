// Landing page [A]
//
// Logged-in users go straight to their own home; everyone else sees the intro.

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth/session';
import { env } from '@/server/env';
import { ROLE_HOME } from '@/lib/validators/auth';

const FEATURES = [
  { title: 'Measurements saved', text: 'Every customer, every garment type, with history. No more paper naap register.' },
  { title: 'No overbooking', text: 'Due dates respect the shop’s daily stitching capacity, even before Eid.' },
  { title: 'Track every piece', text: 'Booked → Cutting → Stitching → Ready → Delivered, with a QR code on every slip.' },
];

export default async function HomePage() {
  const user = await getSession();
  if (user) redirect(ROLE_HOME[user.role]);

  const statusUrl = `${env().STATUS_BASE_URL}/s`;

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-6 py-10">
      <header className="flex items-center justify-between">
        <span className="text-lg font-bold text-teal-700">SilaiBook</span>
        <Link href="/login" className="text-sm font-medium text-gray-700 hover:text-teal-700">
          Log in
        </Link>
      </header>

      <section className="flex flex-1 flex-col justify-center py-16">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
          Every suit tracked, from cutting to delivery.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-gray-600">
          SilaiBook keeps your customers’ measurements, books orders within your daily capacity, and tells customers
          when their clothes are ready.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-lg bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="inline-flex h-11 items-center rounded-lg border border-gray-300 bg-white px-5 text-sm font-medium text-gray-900 hover:bg-gray-50"
          >
            Create customer account
          </Link>
          <a
            href={statusUrl}
            className="inline-flex h-11 items-center px-2 text-sm font-medium text-teal-700 hover:underline"
          >
            Check an order’s status →
          </a>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">{f.title}</h2>
            <p className="mt-1 text-sm text-gray-600">{f.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
