// Deliver / Cancel buttons of the order detail page [C]
//
// Client Component. Both steps are final, so each asks once more before it
// sends PATCH /api/orders/:id/status. Delivering with money still due needs the
// owner's explicit "deliver anyway", sent as override: true.

'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { api, errorMessage } from '@/lib/apiClient';
import { formatRs } from '@/lib/format';
import { useRefresh } from '@/lib/useRefresh';

export interface OrderActionsProps {
  orderId: number;
  status: string;
  /** Rupees still due. */
  balance: number;
}

export default function OrderActions({ orderId, status, balance }: OrderActionsProps) {
  const { refresh, refreshing } = useRefresh();
  const [asking, setAsking] = useState<'delivered' | 'cancelled' | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const saving = sending || refreshing;
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setSending(true);
    setError(null);
    try {
      await api.patch(`/orders/${orderId}/status`, {
        status: asking,
        override: asking === 'delivered' && balance > 0,
        note,
      });
      setAsking(null);
      setNote('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
      refresh();
    }
  }

  function close() {
    setAsking(null);
    setNote('');
    setError(null);
  }

  // Delivered and cancelled orders are finished; one being stitched can't be cancelled.
  if (status !== 'ready' && status !== 'booked') return null;

  if (!asking) {
    return status === 'ready' ? (
      <Button loading={refreshing} onClick={() => setAsking('delivered')}>Mark delivered</Button>
    ) : (
      <Button variant="secondary" loading={refreshing} onClick={() => setAsking('cancelled')}>
        Cancel order
      </Button>
    );
  }

  const question =
    asking === 'cancelled'
      ? 'Cancel this order? Its place on the due date is given back. This cannot be undone.'
      : balance > 0
        ? `${formatRs(balance)} is still due. Deliver anyway?`
        : 'Hand this order over to the customer? This cannot be undone.';
  const yes = asking === 'cancelled' ? 'Yes, cancel order' : balance > 0 ? 'Deliver anyway' : 'Yes, delivered';

  return (
    <div role="group" aria-label="Confirm" className="w-full animate-open space-y-3 rounded-xl border border-tape-200 bg-tape-50 p-4">
      <p className="text-sm font-medium text-tape-900">{question}</p>
      <Input label="Note (optional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button variant={asking === 'cancelled' || balance > 0 ? 'danger' : 'primary'} loading={saving} onClick={confirm}>
          {yes}
        </Button>
        <Button variant="secondary" disabled={saving} onClick={close}>
          Go back
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
