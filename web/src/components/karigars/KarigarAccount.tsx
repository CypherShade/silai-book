// Bottom of the karigar's work list: who is logged in, Edit profile and Log out (Client Component) [C]

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useAppDispatch } from '@/store';
import { logout } from '@/store/authSlice';

export default function KarigarAccount({ name, editing, onEdit }: { name: string; editing: boolean; onEdit: () => void }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    setBusy(true);
    await dispatch(logout());
    router.replace('/login');
    router.refresh();
  }

  return (
    <div className="mx-4 space-y-2 border-t border-gray-300 py-3">
      <p className="truncate px-1 text-sm font-semibold text-gray-900">{name}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" aria-pressed={editing} className={editing ? 'border-brand-500!' : ''} onClick={onEdit}>
          <Icon name="settings" className="size-4" />
          Edit profile
        </Button>
        <Button variant="secondary" size="sm" loading={busy} onClick={onLogout}>
          {!busy && <Icon name="logout" className="size-4" />}
          Log out
        </Button>
      </div>
    </div>
  );
}
