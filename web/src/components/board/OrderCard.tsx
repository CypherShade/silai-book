// OrderCard [C]
//
// One order on the board: number, customer, due date, money due, and its
// pieces. Each piece has its karigar and a button for its next step.
// Only props, no store: the board passes the data and the two callbacks.

import Link from 'next/link';
import Button from '@/components/ui/Button';
import KarigarSelect from '@/components/karigars/KarigarSelect';
import StatusBadge from '@/components/orders/StatusBadge';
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
  onMove: (orderId: number, itemId: number, status: string) => void;
  onAssign: (orderId: number, itemId: number, karigarId: number | null) => void;
}

/** Late only while there is still work to do. */
function isLate(order: OrderListItem, today: string): boolean {
  return order.dueDate < today && !['ready', 'delivered', 'cancelled'].includes(order.status);
}

export default function OrderCard({ order, karigars, today, savingItemId, onMove, onAssign }: OrderCardProps) {
  return (
    <article aria-label={`Order ${order.orderNo}`} className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <Link href={`/owner/orders/${order.id}`} className="font-semibold text-teal-700 hover:underline">
          {order.orderNo}
        </Link>
        {order.balance > 0 && <span className="text-xs tabular-nums text-gray-600">{formatRs(order.balance)} due</span>}
      </div>
      <p className="truncate text-sm text-gray-900">{order.customer.name}</p>
      <p className={`text-xs ${isLate(order, today) ? 'font-medium text-red-700' : 'text-gray-600'}`}>
        {isLate(order, today) ? 'Late: ' : ''}
        {formatDate(order.dueDate)}
      </p>

      <ul className="mt-2 space-y-3 border-t border-gray-100 pt-2">
        {order.items.map((item) => {
          const saving = savingItemId === item.id;
          return (
            <li key={item.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm text-gray-800">{item.garmentName}</span>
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
