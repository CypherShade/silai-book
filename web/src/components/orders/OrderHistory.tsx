// OrderHistory [C]
//
//   <OrderHistory entries={await getOrderHistory(order.id, user)} />
//
// The order's status changes, oldest first: what, when, who and their note.

import StatusBadge from '@/components/orders/StatusBadge';
import type { HistoryEntry } from '@/lib/validators/workflow';

/** In the shop's time zone, whatever the server's own clock is set to. */
function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  });
}

export default function OrderHistory({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-gray-600">Nothing has happened yet.</p>;
  return (
    <ol className="ml-1.5 space-y-5 border-l-2 border-dashed border-thread-300">
      {entries.map((e) => (
        <li key={e.id} className="relative pl-5 text-sm">
          <span aria-hidden="true" className="absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-white bg-thread-500" />
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-gray-900">{e.garmentName ?? 'Whole order'}</span>
            <StatusBadge status={e.to} />
          </div>
          <p className="text-xs text-gray-600">
            <time dateTime={e.createdAt}>{formatWhen(e.createdAt)}</time>
            {e.changedBy && ` by ${e.changedBy}`}
          </p>
          {e.note && <p className="text-gray-700">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}
