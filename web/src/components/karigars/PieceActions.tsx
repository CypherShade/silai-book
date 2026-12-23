// The "Start cutting" / "Mark ready" button on a karigar's piece (Client Component) [C]
//
// Asks the state machine which moves a karigar can make from here, so there is
// never a button that the server would refuse.

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { api, errorMessage } from '@/lib/apiClient';
import { moveLabel } from '@/lib/moveLabel';
import { nextItemStatuses } from '@/server/workflow/stateMachine';

export default function PieceActions({ orderId, itemId, status }: { orderId: number; itemId: number; status: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move(to: string) {
    setSaving(true);
    setError(null);
    try {
      await api.patch(`/orders/${orderId}/items/${itemId}/status`, { status: to });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
      router.refresh(); // also after an error: the owner may have changed the piece meanwhile
    }
  }

  return (
    <>
      {nextItemStatuses(status, 'karigar').map((to) => (
        <Button key={to} fullWidth loading={saving} onClick={() => move(to)}>
          {moveLabel(status, to)}
        </Button>
      ))}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </>
  );
}
