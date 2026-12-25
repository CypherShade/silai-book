// OrderCard [C]
//
// One order on the board, as a row: garment, customer, due date, how far it is,
// its karigar, the button for the next step, and the money due. An order with
// several pieces opens to show a row for each piece.
// Only props, no store: the board passes the data and the two callbacks.
//
// Where the board is narrow (phones) the same parts stack into a small card.

'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import StageBar from '@/components/board/StageBar';
import KarigarSelect from '@/components/karigars/KarigarSelect';
import Button from '@/components/ui/Button';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Icon from '@/components/ui/Icon';
import { dueInfo, shortDate } from '@/lib/dueInfo';
import { formatDate, formatRs } from '@/lib/format';
import { moveLabel } from '@/lib/moveLabel';
import { orderGroup } from '@/lib/orderGroups';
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

const ROW =
  'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-3.5 py-3 ' +
  '@4xl:grid-cols-[2.75rem_minmax(0,1fr)_6.5rem_8rem_minmax(9.5rem,13rem)_9.5rem_4.75rem] @4xl:py-2';
/** Full width in the narrow card, one cell in the row. */
const WIDE = 'col-span-3 min-w-0 @4xl:col-span-1';

/** 'Sun, 27 Dec', or '26 Oct 2027' when it is not this year. */
function dueDay(date: string, today: string): string {
  return date.slice(0, 4) === today.slice(0, 4) ? formatDate(date).replace(/ \d{4}$/, '') : shortDate(date, today);
}

export default function OrderCard({ order, karigars, today, savingItemId, onMove, onAssign }: OrderCardProps) {
  const [open, setOpen] = useState(false);
  const piecesId = useId();
  const late = orderGroup(order, today) === 'late';
  const single = order.items.length === 1 ? order.items[0] : undefined;

  /** The karigar dropdown and the next step of one piece: two cells of a row. */
  const controls = (item: OrderListItem['items'][number]) => {
    const saving = savingItemId === item.id;
    const next = nextItemStatuses(item.status, 'owner');
    return (
      <>
        <div className={WIDE}>
          <KarigarSelect
            pieceName={`${item.garmentName}, ${order.orderNo}`}
            status={item.status}
            current={item.karigar}
            karigars={karigars}
            disabled={saving}
            onAssign={(karigarId) => onAssign(order.id, item.id, karigarId)}
          />
        </div>
        <div className={WIDE}>
          {next.map((to) => {
            // Cutting can't start before someone has the piece.
            const needsKarigar = to === 'cutting' && !item.karigar;
            const label = moveLabel(item.status, to);
            return (
              <Button
                key={to}
                size="sm"
                fullWidth
                variant={late && !needsKarigar ? 'primary' : 'secondary'}
                loading={saving}
                disabled={needsKarigar}
                aria-label={needsKarigar ? undefined : `${label}: ${item.garmentName}, ${order.orderNo}`}
                className="px-2!"
                onClick={() => onMove(order.id, item.id, to)}
              >
                {needsKarigar ? 'Choose karigar' : to === 'alteration_requested' ? 'Send back' : label}
              </Button>
            );
          })}
        </div>
      </>
    );
  };

  const money = order.status === 'cancelled' ? '' : order.balance > 0 ? formatRs(order.balance) : 'Paid';
  const moneyColour = order.balance > 0 ? 'text-tape-700' : 'text-thread-700';

  return (
    <article aria-label={`Order ${order.orderNo}`}>
      <div className={`${ROW} transition-colors hover:bg-brand-50 ${open ? 'bg-brand-50' : ''}`}>
        <span className="relative">
          <GarmentIcon garment={(single ?? order.items[0])?.garmentCode ?? ''} className="size-9" />
          {order.items.length > 1 && (
            <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-[11px] font-bold text-white">
              {order.items.length}
            </span>
          )}
        </span>
        <div className="min-w-0">
          <Link
            href={`/owner/orders/${order.id}`}
            title={`Open order ${order.orderNo}`}
            className="group inline-flex max-w-full items-center gap-0.5 text-sm font-semibold text-gray-900 hover:text-brand-600 hover:underline"
          >
            <span className="truncate">{order.customer.name}</span>
            <Icon name="right" className="size-4 text-brand-400 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <p className="truncate text-xs text-gray-600">
            {order.orderNo}
            {single && `, ${single.garmentName}`}
          </p>
        </div>
        <div className="text-right text-sm @4xl:text-left">
          <span title={`Due ${formatDate(order.dueDate)}`} className={late ? 'font-semibold text-red-900' : 'text-gray-900'}>
            {late ? dueInfo(order.dueDate, today).title : dueDay(order.dueDate, today)}
          </span>
          <span className={`block text-xs font-semibold tabular-nums @4xl:hidden ${moneyColour}`}>{money}</span>
        </div>
        <div className={WIDE}>
          <StageBar status={order.status} />
        </div>
        {single ? (
          controls(single)
        ) : (
          <>
            <p className={`${WIDE} hidden text-xs text-gray-600 @4xl:block`}>{order.items.length} pieces, each with its own karigar</p>
            <div className={WIDE}>
              <Button size="sm" variant="secondary" fullWidth className="px-2!" aria-expanded={open} aria-controls={piecesId} onClick={() => setOpen((o) => !o)}>
                {open ? 'Hide' : 'Show'} {order.items.length} pieces
              </Button>
            </div>
          </>
        )}
        <span className={`hidden text-right text-sm font-semibold tabular-nums @4xl:block ${moneyColour}`}>{money}</span>
      </div>

      {!single && open && (
        <ul id={piecesId} className="animate-open divide-y divide-gray-100 border-t border-gray-100 bg-gray-50">
          {order.items.map((item, i) => (
            <li key={item.id} className={ROW}>
              <GarmentIcon garment={item.garmentCode} className="size-9" />
              <div className="col-span-2 min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900">{item.garmentName}</p>
                <p className="text-xs text-gray-600">
                  Piece {i + 1} of {order.items.length}
                </p>
              </div>
              <div className={WIDE}>
                <StageBar status={item.status} />
              </div>
              {controls(item)}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
