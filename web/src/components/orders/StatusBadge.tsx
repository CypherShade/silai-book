// StatusBadge [C]
//
//   <StatusBadge status={order.status} />
//
// The status is always written out, so it never relies on colour alone.

import { statusLabel } from '@/lib/format';

const COLOURS: Record<string, string> = {
  booked: 'bg-gray-100 text-gray-800',
  cutting: 'bg-apricot text-tape-800',
  stitching: 'bg-lilac text-brand-800',
  ready: 'bg-thread-100 text-thread-800',
  alteration_requested: 'bg-blush text-red-900',
  delivered: 'bg-thread-600 text-white',
  cancelled: 'bg-gray-100 text-gray-600 line-through',
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full font-sans tracking-normal px-2.5 py-0.5 text-xs font-semibold ${COLOURS[status] ?? COLOURS.booked}`}
    >
      {statusLabel(status)}
    </span>
  );
}
