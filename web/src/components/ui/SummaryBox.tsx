// One big number in a coloured box, for the row on top of a page
//
//   <SummaryBox value="9" label="Owe you money" hint="Rs 67,000 to collect" look="orange" />
//
// With `href` the whole box is a link; `active` marks the one being shown.

import Link from 'next/link';

const LOOKS = {
  orange: 'bg-tape-400 text-brand-900',
  dark: 'bg-brand-900 text-white',
  purple: 'bg-brand-200 text-brand-900',
  cream: 'bg-apricot text-tape-900',
} as const;

export interface SummaryBoxProps {
  value: string;
  label: string;
  hint: string;
  look: keyof typeof LOOKS;
  href?: string;
  active?: boolean;
}

export default function SummaryBox({ value, label, hint, look, href, active = false }: SummaryBoxProps) {
  const box = `flex min-h-20 items-center gap-3.5 rounded-3xl px-5 py-3 ${LOOKS[look]}`;
  const body = (
    <>
      <span className="font-display text-3xl whitespace-nowrap 2xl:text-4xl">{value}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs">{hint}</span>
      </span>
    </>
  );
  return href ? (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={`${box} transition-shadow hover:shadow-md ${active ? 'ring-2 ring-brand-900 ring-offset-2 ring-offset-page' : ''}`}
    >
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
