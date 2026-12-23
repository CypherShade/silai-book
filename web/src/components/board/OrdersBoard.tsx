// Orders board (Client Component) [C]
//
// One column per status. The orders live in the Redux store (ordersSlice):
// changing a filter dispatches fetchBoard, the buttons on a card dispatch
// moveItem and assignItem, and the columns are drawn again from the new state.

'use client';

import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import OrderCard from '@/components/board/OrderCard';
import { statusLabel } from '@/lib/format';
import { useDebounce } from '@/lib/useDebounce';
import { ORDER_STATUSES } from '@/lib/validators/order';
import type { KarigarOption } from '@/lib/validators/karigar';
import { useAppDispatch, useAppSelector } from '@/store';
import { assignItem, COLUMN_LIMIT, fetchBoard, moveItem, NO_FILTERS, type BoardFilters } from '@/store/ordersSlice';

/** Left to right in the order of the work; alteration sits next to stitching, where it goes back to. */
const COLUMNS = ['booked', 'cutting', 'stitching', 'alteration_requested', 'ready', 'delivered', 'cancelled'];

const SELECT_CLASS =
  'block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:outline-2 focus:outline-teal-700';

export default function OrdersBoard({ karigars, today }: { karigars: KarigarOption[]; today: string }) {
  const dispatch = useAppDispatch();
  const { orders, status, error, savingItemId, actionError } = useAppSelector((s) => s.orders);

  const [filters, setFilters] = useState<BoardFilters>(NO_FILTERS);
  const set = (change: Partial<BoardFilters>) => setFilters((old) => ({ ...old, ...change }));
  // Typing a search waits for a pause; the other filters apply at once.
  const search = useDebounce(filters.search.trim(), 300);
  const { status: column, due, karigar } = filters;

  useEffect(() => {
    void dispatch(fetchBoard({ status: column, due, karigar, search }));
  }, [dispatch, column, due, karigar, search]);

  const reload = () => void dispatch(fetchBoard({ status: column, due, karigar, search }));
  const isFiltered = Object.values(filters).some((v) => v !== '');
  const firstLoad = orders.length === 0 && (status === 'idle' || status === 'loading');

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <Input
          label="Search"
          type="search"
          autoComplete="off"
          maxLength={50}
          placeholder="Order number or phone"
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
        />
        <Input label="Due date" type="date" value={due} onChange={(e) => set({ due: e.target.value })} />
        <div>
          <label htmlFor="board-status" className="mb-1 block text-sm font-medium text-gray-800">
            Status
          </label>
          <select id="board-status" className={SELECT_CLASS} value={column} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="board-karigar" className="mb-1 block text-sm font-medium text-gray-800">
            Karigar
          </label>
          <select id="board-karigar" className={SELECT_CLASS} value={karigar} onChange={(e) => set({ karigar: e.target.value })}>
            <option value="">All</option>
            {karigars.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>
        <Button variant="secondary" disabled={!isFiltered} onClick={() => setFilters(NO_FILTERS)}>
          Clear
        </Button>
      </div>

      {actionError && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {actionError}
        </p>
      )}
      {status === 'failed' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {firstLoad ? (
        <p role="status" className="text-sm text-gray-600">
          Loading orders…
        </p>
      ) : (
        <div
          className={`flex gap-3 overflow-x-auto pb-4 ${status === 'loading' ? 'opacity-60' : ''}`}
          aria-busy={status === 'loading'}
        >
          {COLUMNS.filter((c) => column === '' || c === column).map((c) => {
            const inColumn = orders.filter((o) => o.status === c);
            return (
              <section key={c} aria-label={statusLabel(c)} className="w-64 shrink-0 rounded-xl bg-gray-100 p-3">
                <h2 className="mb-3 text-sm font-semibold text-gray-900">
                  {statusLabel(c)} <span className="font-normal text-gray-600">({inColumn.length})</span>
                </h2>
                <div className="space-y-3">
                  {inColumn.map((o) => (
                    <OrderCard
                      key={o.id}
                      order={o}
                      karigars={karigars}
                      today={today}
                      savingItemId={savingItemId}
                      onMove={(orderId, itemId, to) => void dispatch(moveItem({ orderId, itemId, status: to }))}
                      onAssign={(orderId, itemId, karigarId) => void dispatch(assignItem({ orderId, itemId, karigarId }))}
                    />
                  ))}
                  {inColumn.length === 0 && <p className="text-sm text-gray-600">No orders</p>}
                  {inColumn.length >= COLUMN_LIMIT && (
                    <p className="text-xs text-gray-600">Only the first {COLUMN_LIMIT} are shown. Search or filter to find others.</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
