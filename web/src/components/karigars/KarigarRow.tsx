// One karigar on the owner's Karigars page (Client Component) [C]
//
//   <KarigarRow karigar={k} earned={1800} />   working: a card
//   <KarigarRow karigar={k} />                 switched off: a small row
//
// Shows name, phone and open pieces, with buttons to edit the account and to
// switch it off or on (PATCH /api/karigars/:id).

'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Initials from '@/components/ui/Initials';
import KarigarForm from '@/components/karigars/KarigarForm';
import { api, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';
import { formatRs } from '@/lib/format';
import type { Karigar } from '@/lib/validators/karigar';

const STAT = 'flex flex-col justify-center rounded-2xl px-4 py-3';

export default function KarigarRow({ karigar, earned = 0 }: { karigar: Karigar; earned?: number }) {
  const { refresh, refreshing } = useRefresh();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleActive() {
    setSaving(true);
    setError(null);
    try {
      await api.patch(`/karigars/${karigar.id}`, { isActive: !karigar.isActive });
      refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const buttons = (
    <>
      <Button size="sm" variant="secondary" onClick={() => setEditing(true)} aria-label={`Edit ${karigar.name}`}>
        Edit
      </Button>
      <Button
        size="sm"
        variant="secondary"
        loading={saving || refreshing}
        onClick={toggleActive}
        aria-label={`${karigar.isActive ? 'Switch off' : 'Switch on'} ${karigar.name}`}
      >
        {karigar.isActive ? 'Switch off' : 'Switch on'}
      </Button>
    </>
  );
  const problem = error && (
    <p role="alert" className="mt-2 text-sm text-red-600">
      {error}
    </p>
  );
  const form = (
    <div className="mt-4 animate-open">
      <KarigarForm karigar={karigar} onDone={() => setEditing(false)} />
    </div>
  );

  if (!karigar.isActive) {
    return (
      <li className="px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <Initials name={karigar.name} className="size-9 bg-gray-100 text-xs text-gray-600" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-gray-800">{karigar.name}</p>
            <p className="text-xs tabular-nums text-gray-600">{karigar.phone}</p>
          </div>
          <p className={`text-sm ${karigar.openPieces > 0 ? 'font-bold text-tape-700' : 'text-gray-600'}`}>
            {karigar.openPieces === 0 ? 'No' : karigar.openPieces} open {karigar.openPieces === 1 ? 'piece' : 'pieces'}
          </p>
          {!editing && <div className="flex gap-2">{buttons}</div>}
        </div>
        {problem}
        {editing && form}
      </li>
    );
  }

  return (
    <li className="flex flex-col rounded-3xl bg-white p-5">
      <div className="flex items-center gap-3">
        <Initials name={karigar.name} className="size-12 bg-brand-900 text-white" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-gray-900">{karigar.name}</p>
          <p className="text-sm tabular-nums text-gray-600">{karigar.phone}</p>
        </div>
        <span className="rounded-full bg-thread-100 px-2.5 py-0.5 text-xs font-semibold text-thread-800">Working</span>
      </div>
      {editing ? (
        form
      ) : (
        <>
          <div className="my-4 grid flex-1 grid-cols-2 gap-3">
            <div className={`${STAT} bg-lilac text-brand-900`}>
              <p className="font-display text-3xl">{karigar.openPieces}</p>
              <p className="text-xs">open {karigar.openPieces === 1 ? 'piece' : 'pieces'}</p>
            </div>
            <div className={`${STAT} bg-apricot text-tape-900`}>
              <p className="font-display text-3xl whitespace-nowrap text-brand-900">{formatRs(earned)}</p>
              <p className="text-xs">earned this month</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">{buttons}</div>
        </>
      )}
      {problem}
    </li>
  );
}
