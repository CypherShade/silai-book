// Landing page footer
//
// Link columns on a peach panel, and the name pressed into it, cut off by the
// bottom edge. The columns come into focus one after another as it scrolls in
// (see landing.module.css). Pages that need a login send people there first.

import Link from 'next/link';
import css from '@/app/landing.module.css';

const REPO = 'https://github.com/CypherShade/silai-book';

const COLUMNS = [
  {
    title: 'SilaiBook',
    links: [
      { href: '#shop', label: 'For shops' },
      { href: '#process', label: 'How it works' },
      { href: '#karigars', label: 'For karigars' },
      { href: '#customers', label: 'For customers' },
    ],
  },
  {
    title: 'Customers',
    links: [
      { href: '/register', label: 'Create account' },
      { href: '/customer/orders', label: 'My orders' },
      { href: '/customer/measurements', label: 'My measurements' },
    ],
  },
  {
    title: 'Shop team',
    links: [
      { href: '/owner', label: 'Owner dashboard' },
      { href: '/owner/board', label: 'Orders board' },
      { href: '/owner/orders/new', label: 'New order' },
      { href: '/karigar/pieces', label: 'Karigar’s pieces' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: REPO, label: 'GitHub' },
      { href: `${REPO}/issues`, label: 'Report a problem' },
    ],
  },
];

const LINK =
  'inline-flex items-center gap-2 py-1.5 font-semibold text-plum-950 decoration-ember decoration-2 underline-offset-4 hover:underline';

export default function LandingFooter() {
  return (
    <footer className="overflow-hidden bg-linear-to-b from-peach-light to-peach text-plum-950">
      <div className="mx-auto max-w-[90rem] px-5 pt-20 sm:px-10 lg:px-14 lg:pt-28">
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
          {COLUMNS.map((c) => (
            <div key={c.title} className={css.focusIn}>
              <h2 className={`${css.wordmark} mb-2 text-lg text-plum-800`}>{c.title}</h2>
              <ul>
                {c.links.map((l) => (
                  <li key={l.href}>
                    {l.href.startsWith('https:') ? (
                      <a href={l.href} target="_blank" rel="noreferrer" className={LINK}>
                        {l.label}
                        <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                          <path d="M2 10 10 2M3.5 2H10v6.5" />
                        </svg>
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    ) : (
                      // No prefetch: most of these only lead a visitor to the login page.
                      <Link href={l.href} prefetch={false} className={LINK}>
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-20 flex items-end justify-between gap-6 lg:mt-32 lg:grid lg:grid-cols-4">
          <p className={`${css.wordmark} text-4xl leading-none lg:col-span-3`} aria-hidden="true">
            S.
          </p>
          <p className="text-sm text-plum-800">© {new Date().getFullYear()} SilaiBook. All rights reserved.</p>
        </div>

        {/* The name, pressed into the panel: an inner shadow along the top edges */}
        <svg viewBox="0 0 1000 208" className={`${css.press} mt-8 block w-full`} aria-hidden="true">
          <defs>
            <linearGradient id="press-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--color-ember-light)" stopOpacity="0.45" />
              <stop offset="1" stopColor="var(--color-ember-light)" stopOpacity="0.2" />
            </linearGradient>
            <filter id="press" colorInterpolationFilters="sRGB" x="-2%" y="-5%" width="104%" height="110%">
              <feOffset in="SourceAlpha" dx="0" dy="3" result="moved" />
              <feGaussianBlur in="moved" stdDeviation="2" result="soft" />
              <feComposite in="SourceAlpha" in2="soft" operator="out" result="edge" />
              <feFlood floodColor="#e0681a" floodOpacity="0.75" />
              <feComposite in2="edge" operator="in" result="shadow" />
              <feMerge>
                <feMergeNode in="SourceGraphic" />
                <feMergeNode in="shadow" />
              </feMerge>
            </filter>
          </defs>
          <text x="-6" y="226" textLength="1008" lengthAdjust="spacingAndGlyphs" fontSize="268" fill="url(#press-fill)" filter="url(#press)" className={css.wordmark}>
            SilaiBook
          </text>
        </svg>
      </div>
    </footer>
  );
}
