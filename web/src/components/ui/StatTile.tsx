// One number with its label
//
//   <StatTile label="Cutting" value="4" href="/owner/board?status=cutting" />

import Link from 'next/link';

export interface StatTileProps {
  label: string;
  value: string;
  note?: string;
  href?: string;
  /** Marigold: something here needs the owner. */
  attention?: boolean;
}

export default function StatTile({ label, value, note, href, attention = false }: StatTileProps) {
  const box = `flex h-full flex-col justify-between rounded-2xl border p-4 ${
    attention ? 'border-tape-300 bg-tape-50' : 'border-gray-200 bg-white'
  }`;
  const body = (
    <>
      <p className="text-sm text-gray-600">{label}</p>
      <div>
        <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-gray-900 sm:text-3xl">{value}</p>
        {note && <p className="mt-0.5 text-xs text-gray-600">{note}</p>}
      </div>
    </>
  );
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:border-brand-400`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
