// The karigar's page: work list on the left, the chosen piece on the right (Client Component) [C]
//
// All pieces are already loaded, so choosing one is instant. Several pieces can
// be in progress at once; each opens in the same PieceDetails. The profile
// form opens in the same place. On phones the list comes first and a piece
// opens over it, with a button to go back.

'use client';

import { useState } from 'react';
import KarigarAccount from '@/components/karigars/KarigarAccount';
import PieceDetails from '@/components/karigars/PieceDetails';
import ProfilePanel from '@/components/karigars/ProfilePanel';
import Button from '@/components/ui/Button';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Icon from '@/components/ui/Icon';
import Logo from '@/components/ui/Logo';
import { dueInfo } from '@/lib/dueInfo';
import { statusLabel } from '@/lib/format';
import type { KarigarPiece, KarigarProfile } from '@/lib/validators/karigar';

const PILL = {
  late: 'bg-red-800 text-white',
  today: 'bg-apricot text-tape-800',
  later: 'bg-gray-100 text-gray-800',
};

function PieceRow({ piece, today, selected, onSelect }: { piece: KarigarPiece; today: string; selected: boolean; onSelect: () => void }) {
  const due = dueInfo(piece.dueDate, today);
  const finished = piece.status === 'ready';
  return (
    <li>
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={onSelect}
        className={`flex w-full items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition-colors ${
          selected ? 'border-white bg-white lg:border-brand-500 lg:bg-lilac' : 'border-white bg-white hover:border-brand-300'
        }`}
      >
        {finished ? (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-thread-100 text-thread-700">
            <Icon name="check" className="size-5" />
          </span>
        ) : (
          <GarmentIcon garment={piece.garmentName} className={`size-11 ${selected ? 'lg:bg-white!' : ''}`} />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-base leading-tight font-medium text-gray-900">{piece.garmentName}</span>
          <span className="block truncate text-xs text-gray-700">
            {piece.customerName}, {piece.orderNo}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-700">
            {finished ? (
              'Waiting for the customer'
            ) : (
              <>
                <span className={`rounded-full px-2 py-0.5 font-semibold whitespace-nowrap ${PILL[due.tone]}`}>{due.title}</span>
                {piece.status !== 'booked' && statusLabel(piece.status)}
              </>
            )}
          </span>
        </span>
        <Icon name="right" className="size-4 text-gray-700" />
      </button>
    </li>
  );
}

export default function MyWork({ pieces, today, profile }: { pieces: KarigarPiece[]; today: string; profile: KarigarProfile }) {
  const [chosen, setChosen] = useState<number | 'profile' | null>(null);

  // A piece sent back for alteration was already started, so it is work in progress.
  const groups = [
    { title: 'Working on now', items: pieces.filter((p) => p.status !== 'booked' && p.status !== 'ready') },
    { title: 'Not started yet', items: pieces.filter((p) => p.status === 'booked') },
    { title: 'Finished', items: pieces.filter((p) => p.status === 'ready') },
  ].filter((g) => g.items.length > 0);

  const todo = pieces.filter((p) => p.status !== 'ready');
  const late = todo.filter((p) => p.dueDate < today).length;

  // Nothing chosen yet, or the owner gave the piece to someone else: the first one in the list.
  const piece = chosen === 'profile' ? null : (pieces.find((p) => p.id === chosen) ?? groups[0]?.items[0] ?? null);
  const openOnPhone = chosen === 'profile' || pieces.some((p) => p.id === chosen);

  function choose(next: number | 'profile' | null) {
    setChosen(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <aside className={`bg-gray-100 lg:block lg:w-80 lg:shrink-0 ${openOnPhone ? 'hidden' : ''}`}>
        <div className="flex min-h-dvh flex-col lg:sticky lg:top-0 lg:h-[calc(100dvh-2rem)] lg:min-h-0">
          <div className="px-5 pt-5 pb-3">
            <Logo />
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3">
              <h1 className="text-3xl text-gray-900">My work</h1>
              <p className="text-sm text-gray-700">
                {todo.length} to do
                {late > 0 && (
                  <>
                    , <strong className="font-bold text-red-800">{late} late</strong>
                  </>
                )}
              </p>
            </div>
          </div>

          <nav aria-label="My work" className="flex-1 space-y-4 px-4 pb-4 lg:overflow-y-auto [scrollbar-color:var(--color-gray-300)_transparent] [scrollbar-width:thin]">
            {groups.length === 0 && (
              <p className="rounded-2xl bg-white p-4 text-sm text-gray-700">Nothing to do right now. New work shows here when the owner gives it to you.</p>
            )}
            {groups.map((group) => (
              <section key={group.title}>
                <h2 className="mb-1.5 px-1 text-base font-medium text-gray-900">
                  {group.title} ({group.items.length})
                </h2>
                <ul className="space-y-2">
                  {group.items.map((p) => (
                    <PieceRow key={p.id} piece={p} today={today} selected={p.id === piece?.id} onSelect={() => choose(p.id)} />
                  ))}
                </ul>
              </section>
            ))}
          </nav>

          <KarigarAccount name={profile.name} editing={chosen === 'profile'} onEdit={() => choose('profile')} />
        </div>
      </aside>

      <main className={`min-w-0 flex-1 p-4 lg:block lg:px-6 lg:py-6 ${openOnPhone ? '' : 'hidden'}`}>
        <Button variant="secondary" className="mb-4 lg:hidden" onClick={() => choose(null)}>
          <Icon name="left" />
          Back to my work
        </Button>
        {chosen === 'profile' ? (
          <ProfilePanel profile={profile} />
        ) : piece ? (
          <PieceDetails key={piece.id} piece={piece} today={today} />
        ) : (
          <div className="flex min-h-80 items-center justify-center rounded-3xl bg-white p-6 text-center text-sm text-gray-700">
            Your work will open here.
          </div>
        )}
      </main>
    </>
  );
}
