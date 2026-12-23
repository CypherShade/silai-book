// Grey placeholders shown while a page loads [B]
//
// Used by the loading.tsx files of the customer, booking, report and My orders
// pages. Next.js shows loading.tsx at once when a page is opened and swaps in
// the real page when the server has its data.
//
//   <PageSkeleton label="Loading reports" width="max-w-6xl" stats={4} cards={['h-96', 'h-96']} />

export interface PageSkeletonProps {
  /** Read out by screen readers, e.g. "Loading customers". */
  label: string;
  /** Same max width as the real page, so nothing jumps when it arrives. */
  width: 'max-w-3xl' | 'max-w-5xl' | 'max-w-6xl';
  /** Number of small total boxes above the cards. */
  stats?: number;
  /** One Tailwind height per card. */
  cards: string[];
}

export default function PageSkeleton({ label, width, stats = 0, cards }: PageSkeletonProps) {
  return (
    <div role="status" className={`mx-auto space-y-6 ${width}`}>
      <span className="sr-only">{label}…</span>
      <div aria-hidden="true" className="animate-pulse space-y-6 motion-reduce:animate-none">
        <div className="h-8 w-48 rounded-lg bg-gray-200" />
        {stats > 0 && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: stats }, (_, i) => (
              <div key={i} className="h-24 rounded-xl border border-gray-200 bg-white p-4">
                <div className="h-4 w-20 rounded bg-gray-100" />
                <div className="mt-3 h-6 w-24 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        )}
        {cards.map((height, i) => (
          <div key={i} className={`rounded-xl border border-gray-200 bg-white p-5 shadow-sm ${height}`}>
            <div className="h-5 w-40 rounded bg-gray-200" />
            <div className="mt-5 h-4 w-full rounded bg-gray-100" />
            <div className="mt-3 h-4 w-5/6 rounded bg-gray-100" />
            <div className="mt-3 h-4 w-2/3 rounded bg-gray-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
