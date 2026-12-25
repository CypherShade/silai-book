// Karigar accounts [C]
//
// Server Component: reads through the karigars service directly. The forms
// and buttons are Client Components that call /api/karigars and then
// router.refresh(), which runs this page again.
//
// Working karigars get a card with their pieces and pay of this month;
// switched off ones a small row in a list that folds away.

import type { Metadata } from 'next';
import Link from 'next/link';
import KarigarForm from '@/components/karigars/KarigarForm';
import KarigarRow from '@/components/karigars/KarigarRow';
import { buttonClass } from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import SummaryBox from '@/components/ui/SummaryBox';
import { formatRs } from '@/lib/format';
import { shopToday } from '@/lib/validators/reports';
import { listKarigars } from '@/server/services/karigars';
import { getPayoutsReport } from '@/server/services/reports';

export const metadata: Metadata = { title: 'Karigars' };

const pieces = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;

export default async function OwnerKarigarsPage() {
  const [karigars, payouts] = await Promise.all([listKarigars(), getPayoutsReport(shopToday().slice(0, 7))]);
  const working = karigars.filter((k) => k.isActive);
  const off = karigars.filter((k) => !k.isActive);
  const stuck = off.filter((k) => k.openPieces > 0);
  const openPieces = (list: typeof karigars) => list.reduce((sum, k) => sum + k.openPieces, 0);
  const earned = new Map(payouts.karigars.map((p) => [p.karigarId, p.amount]));

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-4">
        <h1 className="text-4xl text-gray-900">Karigars</h1>
        <p className="text-sm text-gray-700">
          {working.length} working, {off.length} switched off
        </p>
      </header>

      <section aria-label="Summary" className="grid gap-4 md:grid-cols-3">
        <SummaryBox
          value={String(openPieces(stuck))}
          label={openPieces(stuck) === 1 ? 'Piece needs a new karigar' : 'Pieces need a new karigar'}
          hint={stuck.length > 0 ? 'Their karigar is switched off' : 'Nothing to hand over'}
          look="orange"
        />
        <SummaryBox
          value={String(openPieces(working))}
          label={openPieces(working) === 1 ? 'Piece being worked on' : 'Pieces being worked on'}
          hint={`By ${working.length} working ${working.length === 1 ? 'karigar' : 'karigars'}`}
          look="dark"
        />
        <SummaryBox
          value={formatRs(payouts.totals.amount)}
          label="Earned this month"
          hint={`By all karigars, ${pieces(payouts.totals.pieces)}`}
          look="purple"
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.9fr_1fr]">
        <div className="flex min-w-0 flex-col gap-4">
          {stuck.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border-l-6 border-tape-400 bg-white px-4 py-3">
              <Icon name="alert" className="size-5 text-tape-700" />
              <div className="min-w-0 flex-1 text-sm text-gray-900">
                {stuck.map((k) => (
                  <p key={k.id}>
                    <strong>{k.name}</strong> is switched off but still has <strong>{pieces(k.openPieces).replace(' ', ' open ')}</strong>.
                  </p>
                ))}
                <p>Give these pieces to another karigar from the Board or the order page.</p>
              </div>
              <Link href="/owner/board" className={buttonClass('secondary', 'sm')}>
                Open board
              </Link>
            </div>
          )}
          <h2 className="-mb-2 px-1 font-sans text-sm font-bold tracking-normal text-gray-900">Working ({working.length})</h2>
          {working.length === 0 ? (
            <p className="rounded-3xl bg-white px-5 py-10 text-center text-sm text-gray-600">
              {karigars.length === 0 ? 'No karigars yet.' : 'Every karigar is switched off.'}
            </p>
          ) : (
            <ul className="grid flex-1 gap-4 sm:grid-cols-2">
              {working.map((k) => (
                <KarigarRow key={k.id} karigar={k} earned={earned.get(k.id)} />
              ))}
            </ul>
          )}
        </div>

        <section className="self-start overflow-hidden rounded-3xl bg-white">
          <header className="bg-lilac px-5 py-4 text-brand-900">
            <h2 className="text-xl">Add karigar</h2>
            <p className="mt-1 text-xs">The karigar logs in with this phone and password to see their pieces.</p>
          </header>
          <div className="p-5">
            <KarigarForm />
          </div>
        </section>
      </div>

      {off.length > 0 && (
        <details open className="group overflow-hidden rounded-3xl bg-white">
          <summary className="flex min-h-12 list-none items-center justify-between bg-gray-100 px-5 text-sm font-bold text-gray-900 [&::-webkit-details-marker]:hidden">
            Switched off ({off.length})
            <span className="font-semibold text-brand-700">
              <span className="group-open:hidden">Show</span>
              <span className="hidden group-open:inline">Hide</span>
            </span>
          </summary>
          <ul className="grid divide-y divide-gray-100 lg:grid-cols-2 lg:gap-px lg:divide-y-0 lg:bg-gray-100 lg:*:bg-white lg:[&>li:last-child:nth-child(odd)]:col-span-2">
            {off.map((k) => (
              <KarigarRow key={k.id} karigar={k} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
