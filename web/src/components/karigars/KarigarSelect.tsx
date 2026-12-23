// "Assign to" dropdown for one piece [C]
//
//   <KarigarSelect pieceName="Kurta" status={item.status} current={item.karigar}
//                  karigars={activeKarigars} disabled={saving} onAssign={(id) => ...} />
//
// Only shows the choice; the parent sends PATCH .../items/:itemId/karigar.

import type { KarigarOption } from '@/lib/validators/karigar';

export interface KarigarSelectProps {
  /** For screen readers: "Karigar for Kurta". */
  pieceName: string;
  status: string;
  current: KarigarOption | null;
  /** Active karigars. */
  karigars: KarigarOption[];
  disabled?: boolean;
  onAssign: (karigarId: number | null) => void;
}

export default function KarigarSelect({ pieceName, status, current, karigars, disabled, onAssign }: KarigarSelectProps) {
  if (status === 'delivered' || status === 'cancelled') {
    return <span className="text-sm text-gray-600">{current?.name ?? 'No karigar'}</span>;
  }
  // The current karigar may be switched off and so missing from the list: keep showing them.
  const options = current && !karigars.some((k) => k.id === current.id) ? [current, ...karigars] : karigars;
  return (
    <select
      aria-label={`Karigar for ${pieceName}`}
      className="block h-8 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900 focus:outline-2 focus:outline-teal-700 disabled:opacity-60"
      value={current?.id ?? ''}
      disabled={disabled}
      onChange={(e) => onAssign(e.target.value === '' ? null : Number(e.target.value))}
    >
      {/* A piece can only be taken back before cutting starts. */}
      <option value="" disabled={status !== 'booked'}>
        No karigar yet
      </option>
      {options.map((k) => (
        <option key={k.id} value={k.id}>
          {k.name}
        </option>
      ))}
    </select>
  );
}
