// How far a piece or an order is, as a short bar with the status in words [C]
//
//   <StageBar status={item.status} />

import { statusLabel } from '@/lib/format';

const STAGES = ['booked', 'cutting', 'stitching', 'ready'];

const COLOURS: Record<string, string> = {
  booked: 'bg-brand-400',
  cutting: 'bg-tape-400',
  stitching: 'bg-tape-400',
  alteration_requested: 'bg-red-400',
  ready: 'bg-thread-400',
  delivered: 'bg-thread-600',
};

export default function StageBar({ status }: { status: string }) {
  if (status === 'cancelled') return <span className="text-xs font-semibold text-gray-600">Cancelled</span>;
  // An alteration goes back to stitching; delivered is past the last step.
  const at = status === 'delivered' ? 3 : STAGES.indexOf(status === 'alteration_requested' ? 'stitching' : status);
  return (
    <div>
      <span className="text-xs font-semibold text-gray-900">{statusLabel(status)}</span>
      <div className="mt-1 flex gap-0.5" aria-hidden="true">
        {STAGES.map((s, i) => (
          <span key={s} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= at ? COLOURS[status] : 'bg-gray-200'}`} />
        ))}
      </div>
    </div>
  );
}
