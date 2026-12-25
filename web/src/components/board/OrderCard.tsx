// OrderCard [C]
//
// One order on the board: number, customer, due date, money due, and its
// pieces. Each piece has its karigar and a button for its next step.
// Only props, no store: the board passes the data and the two callbacks.

import Link from 'next/link';
import Button from '@/components/ui/Button';
import KarigarSelect from '@/components/karigars/KarigarSelect';
import StatusBadge from '@/components/orders/StatusBadge';
import GarmentIcon from '@/components/ui/GarmentIcon';
import { formatDate, formatRs } from '@/lib/format';
import { moveLabel } from '@/lib/moveLabel';
import { nextItemStatuses } from '@/server/workflow/stateMachine';
import type { KarigarOption } from '@/lib/validators/karigar';
import type { OrderListItem } from '@/lib/validators/order';

export interface OrderCardProps {
  order: OrderListItem;
  /** Active karigars, for the "assign to" dropdown. */
  karigars: KarigarOption[];
  /** Today (YYYY-MM-DD) in the shop's time zone, to mark late orders. */
  today: string;
  /** The piece being saved right now, if any. */
  savingItemId: number | null;
  /** Just moved here from another column: play the settle animation. */
  arrived?: boolean;
  onMove: (orderId: number, itemId: number, status: string) => void;
  onAssign: (orderId: number, itemId: number, karigarId: number | null) => void;
}

/** Late only while there is still work to do. */
function isLate(order: OrderListItem, today: string): boolean {
  return order.dueDate < today && !['ready', 'delivered', 'cancelled'].includes(order.status);
}

export default function OrderCard({ order, karigars, today, savingItemId, arrived = false, onMove, onAssign }: OrderCardProps) {
  return (
    <article aria-label={`Order ${order.orderNo}`} className={`rounded-xl border bg-white p-3 ${isLate(order, today) ? 'border-red-300' : 'border-gray-200'} ${arrived ? 'animate-settle' : ''}`}>
      <div className="flex items-baseline justify-between gap-2">
        <Link href={`/owner/orders/${order.id}`} className="truncate font-semibold text-gray-900 hover:text-brand-600 hover:underline">
          {order.customer.name}
        </Link>
        {order.balance > 0 && <span className="shrink-0 text-xs font-semibold tabular-nums text-tape-700">{formatRs(order.balance)} due</span>}
      </div>
      <p className={`text-xs ${isLate(order, today) ? 'font-medium text-red-700' : 'text-gray-600'}`}>
        {order.orderNo}, {isLate(order, today) ? 'late, was due ' : 'due '}
        {formatDate(order.dueDate)}
      </p>

      <ul className="mt-3 space-y-4 border-t border-gray-100 pt-3">
        {order.items.map((item) => {
          const saving = savingItemId === item.id;
          return (
            <li key={item.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-gray-800">
                  <GarmentIcon garment={item.garmentCode} className="size-8" />
                  <span className="truncate">{item.garmentName}</span>
                </span>
                <StatusBadge status={item.status} />
              </div>
              <KarigarSelect
                pieceName={`${item.garmentName}, ${order.orderNo}`}
                status={item.status}
                current={item.karigar}
                karigars={karigars}
                disabled={saving}
                onAssign={(karigarId) => onAssign(order.id, item.id, karigarId)}
              />
              {nextItemStatuses(item.status, 'owner').map((to) => (
                <Button
                  key={to}
                  size="sm"
                  variant="secondary"
                  fullWidth
                  loading={saving}
                  // Cutting can't start before someone has the piece.
                  disabled={to === 'cutting' && !item.karigar}
                  onClick={() => onMove(order.id, item.id, to)}
                >
                  {moveLabel(item.status, to)}
                </Button>
              ))}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
