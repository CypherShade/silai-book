// Orders board (Client Component) [C]
//
// What to do first: orders in groups by due date (late, today, next 7 days,
// later). The four boxes on top count them, and a click shows only that group.
// The orders live in the Redux store (ordersSlice): changing a filter
// dispatches fetchBoard, the buttons on a row dispatch moveItem and assignItem,
// and the rows are drawn again from the new state.

'use client';

import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import { fieldClass } from '@/components/ui/Input';
import OrderCard from '@/components/board/OrderCard';
import Icon from '@/components/ui/Icon';
import { formatDate, statusLabel } from '@/lib/format';
import { groupOrders, ORDER_GROUPS, type OrderGroup } from '@/lib/orderGroups';
import { useDebounce } from '@/lib/useDebounce';
import { addDays, ORDER_STATUSES } from '@/lib/validators/order';
import type { KarigarOption } from '@/lib/validators/karigar';
import { useAppDispatch, useAppSelector } from '@/store';
import { assignItem, COLUMN_LIMIT, fetchBoard, moveItem, NO_FILTERS, type BoardFilters } from '@/store/ordersSlice';

const GROUPS: Record<OrderGroup, { title: string; edge: string }> = {
  late: { title: 'Late', edge: 'border-tape-400' },
  pickup: { title: 'Ready, waiting for the customer', edge: 'border-thread-400' },
  today: { title: 'Due today', edge: 'border-tape-200' },
  week: { title: 'Next 7 days', edge: 'border-brand-300' },
  later: { title: 'Later', edge: 'border-brand-700' },
  finished: { title: 'Delivered and cancelled', edge: 'border-gray-300' },
};

/** Orders shown per group before "Show all", so a long group doesn't push the next one away. */
const SHOWN = 5;

export interface OrdersBoardProps {
  karigars: KarigarOption[];
  today: string;
  /** Status to open on, '' for all of them. */
  initialStatus?: string;
}

/** 'Fri, 1 Jan' */
const dayAndMonth = (date: string) => formatDate(date).replace(/ \d{4}$/, '');

export default function OrdersBoard({ karigars, today, initialStatus = '' }: OrdersBoardProps) {
  const dispatch = useAppDispatch();
  const { orders, status, error, savingItemId, actionError } = useAppSelector((s) => s.orders);

  const [filters, setFilters] = useState<BoardFilters>({ ...NO_FILTERS, status: initialStatus });
  // Phones: the filters fold away so the orders come first.
  const [showFilters, setShowFilters] = useState(false);
  // The box that was clicked: only that group is shown.
  const [only, setOnly] = useState<OrderGroup | null>(null);
  // Groups opened with "Show all".
  const [showAll, setShowAll] = useState<OrderGroup[]>([]);
  const set = (change: Partial<BoardFilters>) => setFilters((old) => ({ ...old, ...change }));
  // Typing a search waits for a pause; the other filters apply at once.
  const search = useDebounce(filters.search.trim(), 300);
  const { status: column, due, karigar } = filters;

  useEffect(() => {
    void dispatch(fetchBoard({ status: column, due, karigar, search }));
  }, [dispatch, column, due, karigar, search]);

  const reload = () => void dispatch(fetchBoard({ status: column, due, karigar, search }));
  const isFiltered = only !== null || Object.values(filters).some((v) => v !== '');
  const firstLoad = orders.length === 0 && (status === 'idle' || status === 'loading');


  const groups = groupOrders(orders, today);
  const visible = ORDER_GROUPS.filter((g) => groups[g].length > 0 && (only === null || g === only));
  const weekEnd = dayAndMonth(addDays(today, 7));
  const tiles: { group: OrderGroup; hint: string; look: string }[] = [
    { group: 'late', hint: groups.late.length > 0 ? 'Do these first' : 'Nothing is late', look: 'bg-tape-400 text-brand-900' },
    { group: 'today', hint: groups.today.length > 0 ? 'Finish these today' : 'Nothing for today', look: 'bg-apricot text-tape-800' },
    { group: 'week', hint: `Until ${weekEnd}`, look: 'bg-brand-200 text-brand-900' },
    { group: 'later', hint: `After ${weekEnd}`, look: 'bg-brand-700 text-white' },
  ];
  const limitReached = ORDER_STATUSES.some((s) => orders.filter((o) => o.status === s).length >= COLUMN_LIMIT);

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="mr-auto pr-4 text-4xl text-gray-900">Board</h1>
        <Button className="sm:hidden" variant="secondary" aria-expanded={showFilters} aria-controls="board-filters" onClick={() => setShowFilters((s) => !s)}>
          <Icon name="filter" />
          {showFilters ? 'Hide filters' : isFiltered ? 'Filters (on)' : 'Filters'}
        </Button>
        <div
          id="board-filters"
          className={`${showFilters ? 'grid' : 'hidden'} w-full grid-cols-1 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center lg:flex-1 lg:flex-nowrap lg:justify-end`}
        >
          <div className="relative sm:w-56 lg:w-auto lg:max-w-64 lg:min-w-40 lg:flex-1">
            <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-gray-500" />
            <input
              type="search"
              aria-label="Search by order number or phone"
              autoComplete="off"
              maxLength={50}
              placeholder="Order no. or phone"
              className={`${fieldClass} pl-10`}
              value={filters.search}
              onChange={(e) => set({ search: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap text-gray-800">
            Due
            <input type="date" aria-label="Due date" className={`${fieldClass} font-normal lg:w-36`} value={due} onChange={(e) => set({ due: e.target.value })} />
          </label>
          <select aria-label="Status" className={`${fieldClass} sm:w-32`} value={column} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
          <select aria-label="Karigar" className={`${fieldClass} sm:w-32`} value={karigar} onChange={(e) => set({ karigar: e.target.value })}>
            <option value="">All karigars</option>
            {karigars.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            disabled={!isFiltered}
            onClick={() => {
              setFilters(NO_FILTERS);
              setOnly(null);
            }}
          >
            Clear
          </Button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {actionError}
        </p>
      )}
      {status === 'failed' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {firstLoad ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Loading orders…</span>
          <div aria-hidden="true" className="grid animate-pulse grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.group} className="h-19 rounded-3xl bg-gray-200" />
            ))}
          </div>
          <div aria-hidden="true" className="h-80 animate-pulse rounded-3xl bg-white" />
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${status === 'loading' ? 'opacity-60' : ''}`} aria-busy={status === 'loading'}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map(({ group, hint, look }) => (
              <button
                key={group}
                type="button"
                aria-pressed={only === group}
                onClick={() => setOnly((old) => (old === group ? null : group))}
                className={`flex h-19 items-center gap-3.5 rounded-3xl px-4 text-left transition-[box-shadow,opacity] hover:shadow-md sm:px-5 ${look} ${
                  only === group ? 'ring-2 ring-brand-900 ring-offset-2 ring-offset-page' : only ? 'opacity-60' : ''
                }`}
              >
                <span className="font-display text-4xl">{groups[group].length}</span>
                <span>
                  <span className="block text-sm font-semibold">{GROUPS[group].title}</span>
                  <span className="block text-xs">{hint}</span>
                </span>
              </button>
            ))}
          </div>

          {visible.map((g) => {
            // Finished orders stay folded unless they were asked for.
            const start = g === 'finished' && column === '' && search === '' ? 0 : SHOWN;
            const all = only === g || showAll.includes(g);
            const rows = all ? groups[g] : groups[g].slice(0, start);
            return (
              <section key={g} aria-label={GROUPS[g].title} className="@container">
                <div className="mb-1.5 flex min-h-8 items-center justify-between gap-3 px-2">
                  <h2 className={`flex items-center gap-1.5 font-sans text-sm font-bold ${g === 'late' ? 'text-red-900' : 'text-gray-900'}`}>
                    {g === 'late' && <Icon name="alert" className="size-4" />}
                    {GROUPS[g].title} ({groups[g].length})
                  </h2>
                  {only !== g && groups[g].length > start && (
                    <button
                      type="button"
                      aria-expanded={all}
                      onClick={() => setShowAll((old) => (old.includes(g) ? old.filter((x) => x !== g) : [...old, g]))}
                      className="rounded-lg px-2 py-1 text-sm font-semibold text-brand-700 hover:underline"
                    >
                      {all ? 'Show less' : `Show all ${groups[g].length}`}
                    </button>
                  )}
                </div>
                {rows.length > 0 && (
                  <div className={`divide-y divide-gray-100 overflow-hidden rounded-2xl border-l-6 bg-white ${GROUPS[g].edge}`}>
                    {rows.map((o) => (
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
                  </div>
                )}
              </section>
            );
          })}

          {visible.length === 0 && status !== 'failed' && (
            <p className="rounded-3xl border border-dashed border-gray-300 px-3 py-10 text-center text-sm text-gray-600">
              {isFiltered ? 'No orders match. Press Clear to see them all.' : 'No orders yet.'}
            </p>
          )}
          {limitReached && <p className="text-xs text-gray-600">Only the first {COLUMN_LIMIT} of a status are shown. Search or filter to find others.</p>}
        </div>
      )}
    </div>
  );
}
