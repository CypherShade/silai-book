// One piece on the order detail page [C]
//
// Client Component: status and next step, karigar, measurements, design photos.
// After every change router.refresh() re-runs the Server Component page, so the
// history, the order's status and the buttons all follow.

'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import PhotoUploader from '@/components/files/PhotoUploader';
import KarigarSelect from '@/components/karigars/KarigarSelect';
import StatusBadge from '@/components/orders/StatusBadge';
import { api, errorMessage } from '@/lib/apiClient';
import { formatRs } from '@/lib/format';
import { moveLabel } from '@/lib/moveLabel';
import { useRefresh } from '@/lib/useRefresh';
import { nextItemStatuses } from '@/server/workflow/stateMachine';
import type { ItemPhoto, KarigarOption, MeasurementLine } from '@/lib/validators/karigar';
import type { OrderItemSummary } from '@/lib/validators/order';

export interface OrderPieceProps {
  orderId: number;
  orderStatus: string;
  item: OrderItemSummary;
  measurements: MeasurementLine[];
  photos: ItemPhoto[];
  /** Active karigars, for the "assign to" dropdown. */
  karigars: KarigarOption[];
}

export default function OrderPiece({ orderId, orderStatus, item, measurements, photos, karigars }: OrderPieceProps) {
  const { refresh, refreshing } = useRefresh();
  const [sending, setSending] = useState(false);
  const saving = sending || refreshing;
  const [error, setError] = useState<string | null>(null);

  /** PATCH .../items/:itemId/status or /karigar, then reload the page's data. */
  async function change(what: 'status' | 'karigar', body: object) {
    setSending(true);
    setError(null);
    try {
      await api.patch(`/orders/${orderId}/items/${item.id}/${what}`, body);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
      refresh(); // also after an error: the karigar may have moved the piece meanwhile
    }
  }

  const next = nextItemStatuses(item.status, 'owner');

  return (
    <li className="space-y-4 py-5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900">
            {item.garmentName} <span className="ml-1 text-sm font-normal tabular-nums text-gray-600">{formatRs(item.price)}</span>
          </h3>
          {item.fabricNote && <p className="text-sm text-gray-700">{item.fabricNote}</p>}
        </div>
        <StatusBadge status={item.status} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-48">
          <KarigarSelect
            pieceName={item.garmentName}
            status={item.status}
            current={item.karigar}
            karigars={karigars}
            disabled={saving}
            onAssign={(karigarId) => void change('karigar', { karigarId })}
          />
        </div>
        {next.map((to) => (
          <Button
            key={to}
            size="sm"
            variant="secondary"
            loading={saving}
            // Cutting can't start before someone has the piece.
            disabled={to === 'cutting' && !item.karigar}
            onClick={() => void change('status', { status: to })}
          >
            {moveLabel(item.status, to)}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="mb-1 text-sm font-medium text-gray-700">
            Measurements{item.profileLabel ? ` (${item.profileLabel})` : ''}
          </h4>
          {measurements.length === 0 ? (
            <p className="text-sm text-amber-800">No measurements yet.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-x-4 text-sm">
              {measurements.map((m) => (
                <div key={m.label} className="flex justify-between border-b border-gray-100 py-1">
                  <dt className="text-gray-600">{m.label}</dt>
                  <dd className="font-medium tabular-nums text-gray-900">
                    {m.value} {m.unit}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div>
          <h4 className="mb-1 text-sm font-medium text-gray-700">Design photos</h4>
          <PhotoUploader
            orderId={orderId}
            itemId={item.id}
            pieceName={item.garmentName}
            photos={photos}
            orderStatus={orderStatus}
          />
        </div>
      </div>
    </li>
  );
}
