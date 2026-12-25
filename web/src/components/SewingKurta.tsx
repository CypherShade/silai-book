// The kurta that gets sewn on the landing, login and register pages
//
// CSS only (see .sew-seam and .sew-needle in globals.css): a mask uncovers the
// dashed seam while the needle travels along the same path. It plays once.
// With reduced motion on, the finished kurta is shown.

const SEAM =
  'M170 34 L112 58 L34 206 L82 232 L126 150 L112 404 L308 404 L294 150 L338 232 L386 206 L308 58 L250 34 Q210 72 170 34 Z';

export default function SewingKurta({ onDark = false, className = '' }: { onDark?: boolean; className?: string }) {
  const cut = onDark ? '#5d4f99' : '#cbc4e4';
  const ink = onDark ? '#ffffff' : '#352a6b';
  return (
    <svg
      viewBox="0 0 520 440"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="A kurta being stitched next to a measuring tape"
    >
      <mask id="sewn" maskUnits="userSpaceOnUse" x="0" y="0" width="520" height="440">
        <path d={SEAM} pathLength={1} className="sew-seam" stroke="#fff" strokeWidth="16" />
      </mask>

      {/* The cut cloth */}
      <path d={SEAM} fill={onDark ? '#352a6b' : '#ffffff'} stroke={cut} strokeWidth="3" />
      {/* Collar, placket and buttons */}
      <path d="M176 42 Q210 84 244 42 M210 68 V190" stroke={ink} strokeWidth="4" />
      <g fill={ink}>
        <circle cx="222" cy="98" r="4" />
        <circle cx="222" cy="130" r="4" />
        <circle cx="222" cy="162" r="4" />
      </g>
      {/* Side slits and cuffs */}
      <path d="M115 340 l10 64 M305 340 l-10 64 M46 190 l46 25 M374 190 l-46 25" stroke={cut} strokeWidth="3" />

      <path d={SEAM} mask="url(#sewn)" stroke="#2aa596" strokeWidth="6" strokeDasharray="13 11" />

      {/* Measuring tape */}
      <rect x="430" y="20" width="52" height="400" rx="6" fill="#f2a92f" />
      <path
        d={Array.from({ length: 19 }, (_, i) => `M430 ${40 + i * 20} h${i % 2 ? 14 : 24}`).join(' ')}
        stroke="#352a6b"
        strokeWidth="4"
      />

      <g className="sew-needle" style={{ offsetPath: `path("${SEAM}")` }}>
        <path d="M-52 -5 L0 0 L-52 5 Q-62 5 -62 0 T-52 -5Z" fill={ink} />
        <path d="M-55 0 h9" stroke={onDark ? '#352a6b' : '#ffffff'} strokeWidth="2.5" />
      </g>
    </svg>
  );
}
