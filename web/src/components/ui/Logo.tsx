// The SilaiBook mark (the open naap book with needle, thread and tape) and name
//
//   <Logo />            on light backgrounds
//   <Logo onDark />     on the indigo sidebar

export default function Logo({ onDark = false }: { onDark?: boolean }) {
  const ink = onDark ? '#ffffff' : '#352a6b';
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 48 40" className="h-8 w-auto" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 6h17q4 0 4 4 0-4 4-4h17v27H28q-4 0-4 4 0-4-4-4H3Z" fill="#fff" stroke={onDark ? '#a9a0cf' : ink} strokeWidth="2.5" />
        <path d="M37 6h8v27h-8Z" fill="#f2a92f" stroke={onDark ? '#a9a0cf' : ink} strokeWidth="2.5" />
        <path d="M37.5 12h3.5M37.5 17h4.5M37.5 22h3.5M37.5 27h4.5" stroke="#352a6b" strokeWidth="1.8" />
        <path d="M8 18q5-7 10-1t13-2" stroke="#2aa596" strokeWidth="2.8" />
        <path d="M16 28 30 11" stroke="#352a6b" strokeWidth="2.8" />
      </svg>
      <span className={`font-display text-xl font-bold ${onDark ? 'text-white' : 'text-brand-700'}`}>SilaiBook</span>
    </span>
  );
}
