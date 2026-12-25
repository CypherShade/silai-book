// One piece on the order detail page [C]
//
// Its price, fabric note, measurements and design photos. The karigar and the
// next step are in the "Next step" box at the top (OrderNextStep).

import PhotoUploader from '@/components/files/PhotoUploader';
import StatusBadge from '@/components/orders/StatusBadge';
import GarmentIcon from '@/components/ui/GarmentIcon';
import { formatRs } from '@/lib/format';
import type { ItemPhoto, MeasurementLine } from '@/lib/validators/karigar';
import type { OrderItemSummary } from '@/lib/validators/order';

export interface OrderPieceProps {
  orderId: number;
  orderStatus: string;
  item: OrderItemSummary;
  measurements: MeasurementLine[];
  photos: ItemPhoto[];
}

export default function OrderPiece({ orderId, orderStatus, item, measurements, photos }: OrderPieceProps) {
  return (
    <li className="space-y-3.5 py-5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <GarmentIcon garment={item.garmentCode} className="size-10" />
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-base leading-tight font-semibold text-gray-900">{item.garmentName}</h3>
          {item.fabricNote && <p className="text-sm break-words text-gray-600">{item.fabricNote}</p>}
        </div>
        <span className="text-sm font-semibold tabular-nums text-gray-900">{formatRs(item.price)}</span>
        <StatusBadge status={item.status} />
      </div>

      <div>
        <h4 className="mb-1.5 font-sans text-sm font-semibold text-gray-800">
          Measurements{item.profileLabel ? ` (${item.profileLabel})` : ''}
        </h4>
        {measurements.length === 0 ? (
          <p className="text-sm text-tape-800">No measurements yet.</p>
        ) : (
          <dl className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
            {measurements.map((m) => (
              <div key={m.label} className="rounded-xl bg-brand-50 px-3 py-1.5">
                <dt className="text-xs text-gray-600">{m.label}</dt>
                <dd className="font-semibold tabular-nums whitespace-nowrap text-gray-900">
                  {m.value} {m.unit}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div className="rounded-2xl border border-dashed border-gray-300 px-3.5 py-3">
        <h4 className="mb-1.5 font-sans text-sm font-semibold text-gray-800">Design photos</h4>
        <PhotoUploader orderId={orderId} itemId={item.id} pieceName={item.garmentName} photos={photos} orderStatus={orderStatus} />
      </div>
    </li>
  );
}
