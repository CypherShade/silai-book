// "My pieces" mobile view [C]
//
// Server Component: the logged-in karigar's own pieces, read through the
// karigars service directly (filtered by the session's user id). One column of
// large cards, because karigars open it on a phone. Pieces still to do come
// first, soonest due on top; finished ones wait below until they are delivered.

import type { Metadata } from 'next';
import Card from '@/components/ui/Card';
import PhotoThumb from '@/components/files/PhotoThumb';
import PieceActions from '@/components/karigars/PieceActions';
import StatusBadge from '@/components/orders/StatusBadge';
import GarmentIcon from '@/components/ui/GarmentIcon';
import { requireSession } from '@/server/auth/session';
import { listKarigarPieces } from '@/server/services/karigars';
import { formatDate } from '@/lib/format';
import { shopToday } from '@/lib/validators/reports';
import type { KarigarPiece } from '@/lib/validators/karigar';

export const metadata: Metadata = { title: 'My pieces' };

function DueDate({ date, today }: { date: string; today: string }) {
  if (date < today) return <span className="font-semibold text-red-900">Late: was due {formatDate(date)}</span>;
  if (date === today) return <span className="font-semibold text-tape-800">Due today</span>;
  return <span className="text-gray-600">Due {formatDate(date)}</span>;
}

function PieceCard({ piece, today }: { piece: KarigarPiece; today: string }) {
  return (
    <li className="space-y-4 rounded-3xl bg-white p-4 sm:p-5">
      <div className={`-mx-1 -mt-1 flex items-start justify-between gap-3 rounded-2xl p-3 ${piece.dueDate < today ? 'bg-blush' : piece.dueDate === today ? 'bg-apricot' : 'bg-gray-50'}`}>
        <div className="flex gap-3">
          <GarmentIcon garment={piece.garmentName} className="size-14" />
          <div>
            <h3 className="text-xl leading-tight font-medium text-gray-900">{piece.garmentName}</h3>
            <p className="text-sm text-gray-600">
              {piece.customerName}, {piece.orderNo}
            </p>
            <p className="text-sm">
              <DueDate date={piece.dueDate} today={today} />
            </p>
          </div>
        </div>
        <StatusBadge status={piece.status} />
      </div>

      {(piece.fabricNote || piece.orderNotes) && (
        <div className="rounded-xl bg-tape-50 p-3 text-sm text-tape-900">
          {piece.fabricNote && <p>{piece.fabricNote}</p>}
          {piece.orderNotes && <p>Order note: {piece.orderNotes}</p>}
        </div>
      )}

      {piece.measurements.length === 0 ? (
        <p className="text-sm text-tape-800">No measurements yet. Ask the owner before cutting.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-x-5 text-base" aria-label={`Measurements for ${piece.garmentName}`}>
          {piece.measurements.map((m) => (
            <div key={m.label} className="flex justify-between gap-2 border-b border-dotted border-gray-300 py-2">
              <dt className="text-gray-600">{m.label}</dt>
              <dd className="whitespace-nowrap font-semibold tabular-nums text-gray-900">
                {m.value} {m.unit}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {piece.photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {piece.photos.map((p, i) => (
            <PhotoThumb key={p.id} url={p.url} alt={`Design photo ${i + 1} for ${piece.garmentName}`} />
          ))}
        </div>
      )}

      <PieceActions orderId={piece.orderId} itemId={piece.id} status={piece.status} />
    </li>
  );
}

export default async function KarigarPiecesPage() {
  const user = await requireSession(['karigar']);
  const pieces = await listKarigarPieces(user.id);
  const today = shopToday();
  const todo = pieces.filter((p) => p.status !== 'ready');
  const finished = pieces.filter((p) => p.status === 'ready');

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-4xl text-gray-900">My pieces</h1>

      <section aria-labelledby="todo" className="space-y-3">
        <h2 id="todo" className="text-xl font-medium text-gray-900">
          To do ({todo.length})
        </h2>
        {todo.length === 0 ? (
          <Card>
            <p className="text-sm text-gray-600">Nothing to do right now. New pieces show here when the owner gives them to you.</p>
          </Card>
        ) : (
          <ul className="space-y-4">
            {todo.map((p) => (
              <PieceCard key={p.id} piece={p} today={today} />
            ))}
          </ul>
        )}
      </section>

      {finished.length > 0 && (
        <section aria-labelledby="finished" className="space-y-3">
          <h2 id="finished" className="text-xl font-medium text-gray-900">
            Finished, waiting for the customer ({finished.length})
          </h2>
          <ul className="divide-y divide-gray-100 rounded-3xl bg-white px-4">
            {finished.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="text-gray-800">
                  {p.garmentName}, {p.orderNo}
                </span>
                <StatusBadge status={p.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
