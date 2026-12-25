// StatusBadge [C]
//
//   <StatusBadge status={order.status} />
//
// The status is always written out, so it never relies on colour alone.

import { statusLabel } from '@/lib/format';

const COLOURS: Record<string, string> = {
  booked: 'bg-gray-100 text-gray-800',
  cutting: 'bg-sky-50 text-sky-800',
  stitching: 'bg-brand-100 text-brand-800',
  ready: 'bg-thread-100 text-thread-800',
  alteration_requested: 'bg-tape-100 text-tape-800',
  delivered: 'bg-thread-600 text-white',
  cancelled: 'bg-gray-100 text-gray-600 line-through',
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${COLOURS[status] ?? COLOURS.booked}`}
    >
      {statusLabel(status)}
    </span>
  );
}
