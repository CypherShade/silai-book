// Sidebar [A]
//
// Side navigation on larger screens, a top bar with scrollable links on phones.
// The links for each role are passed in by app/<role>/layout.tsx.
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import UserMenu from '@/components/nav/UserMenu';

export interface NavLink {
  href: string;
  label: string;
}

/** A link is active on its own page and its sub-pages; the area home only on itself. */
function isActive(pathname: string, href: string, homeHref: string): boolean {
  if (href === homeHref) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Sidebar({ title, links }: { title: string; links: NavLink[] }) {
  const pathname = usePathname();
  const homeHref = links[0]?.href ?? '/';

  const linkClass = (active: boolean) =>
    [
      'block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      active ? 'bg-teal-50 text-teal-800' : 'text-gray-700 hover:bg-gray-100',
    ].join(' ');

  return (
    <>
      {/* Phones: top bar */}
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href={homeHref} className="font-bold text-teal-700">
            SilaiBook
          </Link>
          <UserMenu compact />
        </div>
        <nav aria-label={`${title} navigation`} className="flex gap-1 overflow-x-auto px-2 pb-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass(isActive(pathname, l.href, homeHref))}>
              {l.label}
            </Link>
          ))}
        </nav>
      </header>

      {/* Larger screens: sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-gray-200 bg-white md:flex">
        <div className="px-5 py-5">
          <Link href={homeHref} className="text-lg font-bold text-teal-700">
            SilaiBook
          </Link>
          <p className="text-xs uppercase tracking-wide text-gray-500">{title}</p>
        </div>
        <nav aria-label={`${title} navigation`} className="flex-1 space-y-1 overflow-y-auto px-3">
          {links.map((l) => {
            const active = isActive(pathname, l.href, homeHref);
            return (
              <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined} className={linkClass(active)}>
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-gray-200 p-4">
          <UserMenu />
        </div>
      </aside>
    </>
  );
}
