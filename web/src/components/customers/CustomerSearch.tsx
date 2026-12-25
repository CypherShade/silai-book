// Customer search with debounce (Client Component) [B]
//
// The list itself is rendered by the Server Component page. This box only
// updates ?q= in the URL 300 ms after the owner stops typing; Next.js then
// re-runs the page on the server with the new search and streams the result.

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { fieldClass } from '@/components/ui/Input';
import { useDebounce } from '@/lib/useDebounce';
import { useShownTransition } from '@/lib/useShownTransition';

const DEBOUNCE_MS = 300;

export default function CustomerSearch({ defaultQuery }: { defaultQuery: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(defaultQuery);
  const [isPending, startTransition] = useShownTransition();
  const lastSent = useRef(defaultQuery);
  // Follows the box 300 ms after typing pauses.
  const search = useDebounce(query.trim(), DEBOUNCE_MS);

  useEffect(() => {
    if (search === lastSent.current) return;
    lastSent.current = search;
    startTransition(() => {
      router.replace(search ? `${pathname}?q=${encodeURIComponent(search)}` : pathname, { scroll: false });
    });
  }, [search, pathname, router, startTransition]);

  return (
    <div className="relative">
      <label htmlFor="customer-search" className="sr-only">
        Search customers
      </label>
      <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-gray-400" />
      <input
        id="customer-search"
        type="search"
        autoComplete="off"
        maxLength={50}
        placeholder="Search by name or phone"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={`${fieldClass} pr-10 pl-10`}
      />
      {isPending && (
        <span
          className="absolute right-3 top-3.5 size-4 animate-spin rounded-full border-2 border-brand-700 border-t-transparent"
          aria-label="Searching"
          role="status"
        />
      )}
    </div>
  );
}
