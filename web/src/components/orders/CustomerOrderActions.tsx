// CustomerOrderActions [C]
//
//   <CustomerOrderActions orderId={order.id} orderNo={order.orderNo} status={order.status} />
//
// Client Component under each order on the customer's My orders page: open the
// PDF slip and, while no work has started (Booked), cancel the order. Cancelling
// is final, so it asks once more before PATCH /api/orders/:id/status. The server
// checks again that the order is the customer's own and still Booked.

'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import { api, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';

export interface CustomerOrderActionsProps {
  orderId: number;
  orderNo: string;
  status: string;
}

export default function CustomerOrderActions({ orderId, orderNo, status }: CustomerOrderActionsProps) {
  const { refresh, refreshing } = useRefresh();
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saving = sending || refreshing;

  async function cancel() {
    setSending(true);
    setError(null);
    try {
      await api.patch(`/orders/${orderId}/status`, { status: 'cancelled' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAsking(false);
      setSending(false);
      refresh(); // also after an error: the shop may have started cutting meanwhile
    }
  }

  // A cancelled order has no slip to bring and nothing left to cancel.
  if (status === 'cancelled') return null;

  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      {asking ? (
        <div role="group" aria-label={`Cancel ${orderNo}`} className="space-y-3 rounded-lg bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-950">Cancel {orderNo}? This cannot be undone.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="danger" loading={saving} onClick={cancel}>
              Yes, cancel order
            </Button>
            <Button size="sm" variant="secondary" disabled={saving} onClick={() => setAsking(false)}>
              Keep order
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {/* A plain link: the browser opens the PDF in a new tab. */}
          <a
            href={`/api/orders/${orderId}/slip`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Slip for ${orderNo}`}
            className="inline-flex h-8 items-center rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-900 hover:bg-gray-50"
          >
            View slip
          </a>
          {status === 'booked' && (
            <Button
              size="sm"
              variant="secondary"
              loading={saving}
              aria-label={`Cancel order ${orderNo}`}
              onClick={() => {
                setError(null);
                setAsking(true);
              }}
            >
              Cancel order
            </Button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
