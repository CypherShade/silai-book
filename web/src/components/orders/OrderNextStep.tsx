// The "Next step" box of the order page [C]
//
//   <OrderNextStep orderId={order.id} orderStatus={order.status} items={order.items} karigars={karigars} />
//
// What has to happen now, with a line for each piece: its karigar and the
// button for its next step. After every change router.refresh() re-runs the
// Server Component page, so the history, the order's status and the buttons
// all follow.

'use client';

import { useState } from 'react';
import KarigarSelect from '@/components/karigars/KarigarSelect';
import Button from '@/components/ui/Button';
import { api, errorMessage } from '@/lib/apiClient';
import { statusLabel } from '@/lib/format';
import { moveLabel } from '@/lib/moveLabel';
import { useRefresh } from '@/lib/useRefresh';
import { nextItemStatuses } from '@/server/workflow/stateMachine';
import type { KarigarOption } from '@/lib/validators/karigar';
import type { OrderPiece } from '@/lib/validators/order';

export interface OrderNextStepProps {
  orderId: number;
  orderStatus: string;
  items: OrderPiece[];
  /** Active karigars, for the "assign to" dropdown. */
  karigars: KarigarOption[];
}

/** The box's title: what the owner should see to first. */
function whatNow(orderStatus: string, items: OrderPiece[]): string {
  if (orderStatus === 'delivered') return 'Delivered to the customer';
  if (orderStatus === 'cancelled') return 'This order is cancelled';
  if (orderStatus === 'ready') return 'Ready to hand over';
  const [first] = items;
  if (items.length !== 1 || !first) {
    const left = items.filter((i) => i.status !== 'ready').length;
    return `${left} of ${items.length} pieces to finish`;
  }
  const piece = `the ${first.garmentName}`;
  if (first.status === 'booked') return first.karigar ? `Start cutting ${piece}` : `Choose a karigar for ${piece}`;
  if (first.status === 'cutting') return `Start stitching ${piece}`;
  if (first.status === 'alteration_requested') return `Alter ${piece}`;
  return `Finish stitching ${piece}`;
}

export default function OrderNextStep({ orderId, orderStatus, items, karigars }: OrderNextStepProps) {
  const { refresh, refreshing } = useRefresh();
  /** The piece being saved. */
  const [sending, setSending] = useState<number | null>(null);
  const [busyItem, setBusyItem] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const closed = orderStatus === 'delivered' || orderStatus === 'cancelled';

  /** PATCH .../items/:itemId/status or /karigar, then reload the page's data. */
  async function change(itemId: number, what: 'status' | 'karigar', body: object) {
    setSending(itemId);
    setBusyItem(itemId);
    setError(null);
    try {
      await api.patch(`/orders/${orderId}/items/${itemId}/${what}`, body);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(null);
      refresh(); // also after an error: the karigar may have moved the piece meanwhile
    }
  }

  return (
    <section aria-label="Next step" className="flex flex-col justify-between gap-4 rounded-3xl bg-tape-400 p-5 text-brand-900">
      <div>
        <p className="text-xs font-bold">{closed ? 'Finished' : 'Next step'}</p>
        <h2 className="text-2xl leading-tight">{whatNow(orderStatus, items)}</h2>
      </div>
      <ul className="space-y-3">
        {items.map((item) => {
          const saving = busyItem === item.id && (sending === item.id || refreshing);
          return (
            <li key={item.id}>
              {(items.length > 1 || closed) && (
                <p className="mb-1 text-sm font-semibold">
                  {item.garmentName}, {statusLabel(item.status).toLowerCase()}
                  {closed && item.karigar && ` (${item.karigar.name})`}
                </p>
              )}
              {!closed && (
                <div className="flex items-center gap-2.5">
                  <div className="min-w-0 flex-1">
                    <KarigarSelect
                      pieceName={item.garmentName}
                      status={item.status}
                      current={item.karigar}
                      karigars={karigars}
                      disabled={saving}
                      onAssign={(karigarId) => void change(item.id, 'karigar', { karigarId })}
                    />
                  </div>
                  {nextItemStatuses(item.status, 'owner').map((to) => {
                    // Cutting can't start before someone has the piece.
                    const needsKarigar = to === 'cutting' && !item.karigar;
                    const label = moveLabel(item.status, to);
                    return (
                      <Button
                        key={to}
                        variant="secondary"
                        loading={saving}
                        disabled={needsKarigar}
                        aria-label={`${label}: ${item.garmentName}`}
                        // The dark button is the work; sending a ready piece back is the exception.
                        className={to === 'alteration_requested' ? 'px-4!' : 'border-brand-900! bg-brand-900! px-4! text-white! hover:bg-brand-800!'}
                        onClick={() => void change(item.id, 'status', { status: to })}
                      >
                        {to === 'alteration_requested' ? 'Send back' : label}
                      </Button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="rounded-xl bg-white p-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
