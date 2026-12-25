// One karigar on the owner's Karigars page (Client Component) [C]
//
// Shows name, phone and open pieces, with buttons to edit the account and to
// switch it off or on (PATCH /api/karigars/:id).

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import KarigarForm from '@/components/karigars/KarigarForm';
import { api, errorMessage } from '@/lib/apiClient';
import type { Karigar } from '@/lib/validators/karigar';

export default function KarigarRow({ karigar }: { karigar: Karigar }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleActive() {
    setSaving(true);
    setError(null);
    try {
      await api.patch(`/karigars/${karigar.id}`, { isActive: !karigar.isActive });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-gray-900">
            {karigar.name}
            {!karigar.isActive && (
              <span className="ml-2 rounded-full bg-gray-100 px-2.5 font-sans tracking-normal py-0.5 text-xs font-normal text-gray-600">Switched off</span>
            )}
          </p>
          <p className="text-sm text-gray-600">
            <span className="tabular-nums">{karigar.phone}</span>, {karigar.openPieces} open{' '}
            {karigar.openPieces === 1 ? 'piece' : 'pieces'}
          </p>
          {!karigar.isActive && karigar.openPieces > 0 && (
            <p className="mt-1 text-sm text-tape-800">Give these pieces to another karigar from the order page.</p>
          )}
        </div>
        {!editing && (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} aria-label={`Edit ${karigar.name}`}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={saving}
              onClick={toggleActive}
              aria-label={`${karigar.isActive ? 'Switch off' : 'Switch on'} ${karigar.name}`}
            >
              {karigar.isActive ? 'Switch off' : 'Switch on'}
            </Button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
      {editing && (
        <div className="mt-4 animate-open">
          <KarigarForm karigar={karigar} onDone={() => setEditing(false)} />
        </div>
      )}
    </li>
  );
}
