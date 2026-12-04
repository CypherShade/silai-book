// UserMenu [A]
//
// Shows who is logged in and a Log out button.
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { useAppDispatch, useAppSelector } from '@/store';
import { logout } from '@/store/authSlice';

const ROLE_LABEL = { owner: 'Shop owner', karigar: 'Karigar', customer: 'Customer' } as const;

export default function UserMenu({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    setBusy(true);
    await dispatch(logout());
    router.replace('/login');
    router.refresh();
  }

  if (!user) return null;

  return (
    <div className={compact ? 'flex items-center gap-2' : 'flex items-center justify-between gap-3'}>
      <div className={compact ? 'hidden text-right sm:block' : 'min-w-0'}>
        <p className="truncate text-sm font-medium text-gray-900">{user.name}</p>
        <p className="text-xs text-gray-500">{ROLE_LABEL[user.role]}</p>
      </div>
      <Button variant="secondary" size="sm" loading={busy} onClick={onLogout}>
        Log out
      </Button>
    </div>
  );
}
