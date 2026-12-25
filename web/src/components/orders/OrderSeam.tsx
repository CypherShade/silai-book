// OrderSeam
//
//   <OrderSeam status={order.status} />
//
// The order's journey from Booked to Delivered as a seam: the sewn part is
// done, the needle is where the work is now. When the status changes, the
// thread is pulled on to the next stage. An alteration sits at Stitching,
// where the piece goes back to. Cancelled orders have no seam.

import { statusLabel } from '@/lib/format';

const STAGES = ['booked', 'cutting', 'stitching', 'ready', 'delivered'];

export default function OrderSeam({ status, sewIn = false }: { status: string; /** Sew it once when the page opens. */ sewIn?: boolean }) {
  if (status === 'cancelled') return null;
  const at = STAGES.indexOf(status === 'alteration_requested' ? 'stitching' : status);
  if (at < 0) return null;
  const width = `${(at / (STAGES.length - 1)) * 100}%`;

  return (
    <div role="img" aria-label={`Progress: ${statusLabel(status)}, step ${at + 1} of ${STAGES.length}`}>
      <div className="relative mx-[10%] h-7">
        <div className="stitch absolute inset-x-0 top-3 text-gray-300" />
        <div
          className={`absolute left-0 top-3 h-[3px] transition-[width] duration-1000 ease-sew ${sewIn ? 'animate-sew-line' : ''}`}
          style={{ width }}
        >
          <div className="stitch text-thread-400" />
          {status === 'delivered' ? (
            <svg viewBox="0 0 24 24" className="absolute -right-3 -top-[11px] size-6" aria-hidden="true">
              <circle cx="12" cy="12" r="11" className="fill-thread-600" />
              <path d="M7 12.5 10.5 16 17 8.5" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 30 24" className="absolute -right-6 -top-[11px] h-6 w-[30px]" aria-hidden="true">
              <path d="M1 13.5 24 9q5 0 4 3t-5 2Z" className="fill-brand-700" />
              <circle cx="24" cy="11.7" r="1.3" fill="#fff" />
            </svg>
          )}
        </div>
      </div>
      <ol className="grid grid-cols-5 text-center text-xs" aria-hidden="true">
        {STAGES.map((s, i) => (
          <li key={s} className={i === at ? 'font-semibold text-gray-900' : i < at ? 'text-thread-700' : 'text-gray-600'}>
            {i === at && status === 'alteration_requested' ? 'Alteration' : statusLabel(s)}
          </li>
        ))}
      </ol>
    </div>
  );
}
