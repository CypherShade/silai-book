// UserMenu [A]
//
// Shows who is logged in and a Log out button.
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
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
    <div className={compact ? 'flex items-center gap-2' : 'space-y-3 border-t border-brand-600 pt-4'}>
      <div className={compact ? 'hidden text-right sm:block' : 'min-w-0 px-1'}>
        <p className={`truncate text-sm font-semibold ${compact ? 'text-gray-900' : 'text-white'}`}>{user.name}</p>
        <p className={`text-xs ${compact ? 'text-gray-600' : 'text-brand-200'}`}>{ROLE_LABEL[user.role]}</p>
      </div>
      <Button
        variant={compact ? 'ghost' : 'secondary'}
        size="sm"
        fullWidth={!compact}
        loading={busy}
        onClick={onLogout}
      >
        {!busy && <Icon name="logout" className="size-4" />}
        Log out
      </Button>
    </div>
  );
}
