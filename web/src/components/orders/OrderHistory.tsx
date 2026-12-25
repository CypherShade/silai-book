// OrderHistory [C]
//
//   <OrderHistory entries={await getOrderHistory(order.id, user)} />
//
// The order's status changes, the newest first: what, when, who and their
// note. The last three, and the rest behind "Show all".

'use client';

import { useState } from 'react';
import StatusBadge from '@/components/orders/StatusBadge';
import Card from '@/components/ui/Card';
import type { HistoryEntry } from '@/lib/validators/workflow';

const SHOWN = 3;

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

/** `entries` come oldest first, as the service returns them. */
export default function OrderHistory({ entries }: { entries: HistoryEntry[] }) {
  const [all, setAll] = useState(false);
  const newest = [...entries].reverse();
  return (
    <Card
      title="History"
      actions={
        entries.length > SHOWN && (
          <button type="button" aria-expanded={all} onClick={() => setAll((a) => !a)} className="text-sm font-semibold text-brand-700 hover:underline">
            {all ? 'Show less' : `Show all ${entries.length}`}
          </button>
        )
      }
    >
      {entries.length === 0 ? (
        <p className="text-sm text-gray-600">Nothing has happened yet.</p>
      ) : (
        <ol className="divide-y divide-gray-100 text-sm">
          {(all ? newest : newest.slice(0, SHOWN)).map((e) => (
            <li key={e.id} className="py-2 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-gray-900">{e.garmentName ?? 'Whole order'}</span>
                <StatusBadge status={e.to} />
              </div>
              <p className="text-xs text-gray-600">
                <time dateTime={e.createdAt}>{formatWhen(e.createdAt)}</time>
                {e.changedBy && ` by ${e.changedBy}`}
              </p>
              {e.note && <p className="break-words text-gray-700">{e.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
