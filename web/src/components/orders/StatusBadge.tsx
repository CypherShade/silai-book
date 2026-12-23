// StatusBadge [C]
//
//   <StatusBadge status={order.status} />
//
// The status is always written out, so it never relies on colour alone.

import { statusLabel } from '@/lib/format';

const COLOURS: Record<string, string> = {
  booked: 'bg-gray-100 text-gray-800',
  cutting: 'bg-sky-50 text-sky-800',
  stitching: 'bg-indigo-50 text-indigo-800',
  ready: 'bg-green-50 text-green-800',
  alteration_requested: 'bg-amber-50 text-amber-900',
  delivered: 'bg-teal-50 text-teal-800',
  cancelled: 'bg-gray-100 text-gray-500 line-through',
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${COLOURS[status] ?? COLOURS.booked}`}
    >
      {statusLabel(status)}
    </span>
  );
}
