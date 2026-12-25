// One piece, opened from the karigar's work list [C]
//
// Every piece uses this same layout: who and when, the steps, the notes, the
// sizes, and one button for the next step.

import PhotoThumb from '@/components/files/PhotoThumb';
import PieceActions from '@/components/karigars/PieceActions';
import PieceSteps from '@/components/karigars/PieceSteps';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Icon from '@/components/ui/Icon';
import { dueInfo, shortDate } from '@/lib/dueInfo';
import type { KarigarPiece } from '@/lib/validators/karigar';

const HEADER = {
  late: { band: 'bg-blush', pill: 'bg-red-800 text-white' },
  today: { band: 'bg-apricot', pill: 'bg-tape-800 text-white' },
  later: { band: 'bg-lilac', pill: 'bg-white text-gray-900' },
  finished: { band: 'bg-thread-100', pill: 'bg-thread-700 text-white' },
};

export default function PieceDetails({ piece, today }: { piece: KarigarPiece; today: string }) {
  const finished = piece.status === 'ready';
  const due = finished
    ? { tone: 'finished' as const, title: 'Finished', detail: `Due ${shortDate(piece.dueDate, today)}` }
    : dueInfo(piece.dueDate, today);
  const look = HEADER[due.tone];
  const inches = piece.measurements.every((m) => m.unit === 'in');

  return (
    <article className="overflow-hidden rounded-3xl bg-white">
      <header className={`flex flex-wrap items-center gap-4 p-4 sm:px-8 sm:py-5 ${look.band}`}>
        <GarmentIcon garment={piece.garmentName} className="size-16 bg-white! sm:size-20" />
        <div className="min-w-0 flex-1">
          <h2 className="text-3xl leading-tight font-medium text-gray-900 sm:text-4xl">{piece.garmentName}</h2>
          <p className="text-gray-800 sm:text-lg">
            {piece.customerName}, {piece.orderNo}
          </p>
        </div>
        <p className={`rounded-2xl px-5 py-2 text-center max-sm:w-full ${look.pill}`}>
          <strong className="block text-xl leading-tight font-bold sm:text-2xl">{due.title}</strong>
          <span>{due.detail}</span>
        </p>
      </header>

      <div className="space-y-6 p-4 sm:p-8 sm:pt-6">
        <PieceSteps status={piece.status} />

        {(piece.fabricNote || piece.orderNotes) && (
          <div className="flex gap-3 rounded-2xl bg-tape-100 p-4 text-lg text-tape-900">
            <Icon name="alert" className="size-7 text-tape-700" />
            <div className="min-w-0 break-words whitespace-pre-line">
              <p className="font-bold">Read before you sew</p>
              {piece.fabricNote && <p>{piece.fabricNote}</p>}
              {piece.orderNotes && <p>{piece.orderNotes}</p>}
            </div>
          </div>
        )}

        {piece.measurements.length === 0 ? (
          <p className="rounded-2xl bg-tape-100 p-4 text-lg font-semibold text-tape-900">No sizes yet. Ask the owner before cutting.</p>
        ) : (
          <section aria-labelledby="sizes">
            <h3 id="sizes" className="mb-2 font-sans text-xl font-bold text-gray-900">
              Sizes {inches && <span className="font-normal text-gray-600">in inches</span>}
            </h3>
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {piece.measurements.map((m) => (
                <div key={m.label} className="rounded-2xl bg-gray-50 px-4 py-2.5">
                  <dt className="text-lg text-gray-600 first-letter:uppercase">{m.label}</dt>
                  <dd className="text-3xl leading-tight font-bold tabular-nums text-gray-900">
                    {m.value}
                    {!inches && <span className="text-lg font-normal"> {m.unit}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {piece.photos.length > 0 && (
          <section aria-labelledby="photos">
            <h3 id="photos" className="mb-2 font-sans text-xl font-bold text-gray-900">
              Design photos
            </h3>
            <div className="flex flex-wrap gap-2">
              {piece.photos.map((p, i) => (
                <PhotoThumb key={p.id} url={p.url} alt={`Design photo ${i + 1} for ${piece.garmentName}`} />
              ))}
            </div>
          </section>
        )}

        {finished ? (
          <p className="flex items-center justify-center gap-2 rounded-2xl bg-thread-100 p-4 text-center text-lg font-semibold text-thread-800">
            <Icon name="check" className="size-6" />
            Your work is done. Waiting for the customer.
          </p>
        ) : (
          <div className="[&>button]:h-16 [&>button]:text-xl">
            <PieceActions orderId={piece.orderId} itemId={piece.id} status={piece.status} />
          </div>
        )}
      </div>
    </article>
  );
}
