// Customer search with debounce (Client Component) [B]
//
// The list itself is rendered by the Server Component page. This box only
// updates ?q= in the URL 300 ms after the owner stops typing; Next.js then
// re-runs the page on the server with the new search and streams the result.

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

const DEBOUNCE_MS = 300;

export default function CustomerSearch({ defaultQuery }: { defaultQuery: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(defaultQuery);
  const [isPending, startTransition] = useTransition();
  const lastSent = useRef(defaultQuery);

  useEffect(() => {
    const q = query.trim();
    if (q === lastSent.current) return;
    // Wait until typing pauses, then search. A new keystroke cancels the timer.
    const timer = setTimeout(() => {
      lastSent.current = q;
      startTransition(() => {
        router.replace(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname, { scroll: false });
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, pathname, router]);

  return (
    <div className="relative">
      <label htmlFor="customer-search" className="sr-only">
        Search customers
      </label>
      <input
        id="customer-search"
        type="search"
        autoComplete="off"
        maxLength={50}
        placeholder="Search by name or phone"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 pr-10 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-2 focus:outline-teal-700"
      />
      {isPending && (
        <span
          className="absolute right-3 top-3 size-4 animate-spin rounded-full border-2 border-teal-700 border-t-transparent"
          aria-label="Searching"
          role="status"
        />
      )}
    </div>
  );
}
