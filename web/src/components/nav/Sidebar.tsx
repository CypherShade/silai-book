// Sidebar [A]
//
// Side navigation on larger screens. On phones: a top bar with the logo and,
// when the role has more than one page, tabs at the bottom within thumb reach.
// The links for each role are passed in by app/<role>/layout.tsx.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import UserMenu from '@/components/nav/UserMenu';
import Icon, { type IconName } from '@/components/ui/Icon';
import Logo from '@/components/ui/Logo';

export interface NavLink {
  href: string;
  label: string;
  icon: IconName;
  /** Phones: 'main' is the raised middle tab, 'more' goes into the More sheet. */
  phone?: 'main' | 'more';
}

/** A link is active on its own page and its sub-pages; the area home only on itself. */
function isActive(pathname: string, href: string, homeHref: string): boolean {
  if (href === homeHref) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

const TAB = 'flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium transition-colors';

export default function Sidebar({ title, links }: { title: string; links: NavLink[] }) {
  const pathname = usePathname();
  const homeHref = links[0]?.href ?? '/';
  const sheet = useRef<HTMLDialogElement>(null);
  const tabs = links.filter((l) => l.phone !== 'more');
  const more = links.filter((l) => l.phone === 'more');
  const moreActive = more.some((l) => isActive(pathname, l.href, homeHref));

  // Going to another page closes the More sheet.
  useEffect(() => sheet.current?.close(), [pathname]);

  return (
    <>
      {/* Phones: top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 md:hidden">
        <Link href={homeHref} aria-label="SilaiBook home">
          <Logo />
        </Link>
        <UserMenu compact />
      </header>

      {/* Phones: bottom tabs */}
      {links.length > 1 && (
        <nav
          aria-label={`${title} navigation`}
          className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-1 border-t border-gray-200 bg-white px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden"
        >
          {tabs.map((l) => {
            const active = isActive(pathname, l.href, homeHref);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? 'page' : undefined}
                className={`${TAB} ${
                  l.phone === 'main'
                    ? 'bg-tape-400 text-brand-900 active:bg-tape-300'
                    : active
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-gray-600'
                }`}
              >
                <Icon name={l.icon} />
                {l.label}
              </Link>
            );
          })}
          {more.length > 0 && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => sheet.current?.showModal()}
              className={`${TAB} ${moreActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600'}`}
            >
              <Icon name="menu" />
              More
            </button>
          )}
        </nav>
      )}

      {more.length > 0 && (
        <dialog
          ref={sheet}
          aria-label="More pages"
          // A click on the dark area around the sheet closes it.
          onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
          className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-white open:animate-sheet backdrop:bg-brand-900/50 md:hidden"
        >
          <div className="space-y-1 p-4 pb-8">
            <div className="flex items-center justify-between pb-2">
              <h2 className="px-3 text-lg font-semibold text-gray-900">More</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => sheet.current?.close()}
                className="flex size-11 items-center justify-center rounded-xl text-gray-700 hover:bg-brand-50"
              >
                <Icon name="close" />
              </button>
            </div>
            {more.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(pathname, l.href, homeHref) ? 'page' : undefined}
                className="flex h-13 items-center gap-3 rounded-xl px-3 font-medium text-gray-900 hover:bg-brand-50 aria-[current]:bg-brand-50"
              >
                <Icon name={l.icon} className="size-5 text-brand-500" />
                {l.label}
              </Link>
            ))}
          </div>
        </dialog>
      )}

      {/* Larger screens: the indigo book cover, with its stitched edge */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-brand-800 md:flex [&_:focus-visible]:outline-tape-400">
        <div className="absolute inset-y-4 right-1.5 border-r-2 border-dashed border-brand-500" aria-hidden="true" />
        <div className="px-5 pt-6 pb-7">
          <Link href={homeHref} aria-label="SilaiBook home">
            <Logo onDark />
          </Link>
        </div>
        <nav aria-label={`${title} navigation`} className="flex-1 space-y-1 overflow-y-auto px-3 pr-5">
          {links.map((l) => {
            const active = isActive(pathname, l.href, homeHref);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  active ? 'bg-white text-brand-800' : 'text-brand-100 hover:bg-brand-700 hover:text-white'
                }`}
              >
                <Icon name={l.icon} />
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 pr-6">
          <UserMenu />
        </div>
      </aside>
    </>
  );
}
