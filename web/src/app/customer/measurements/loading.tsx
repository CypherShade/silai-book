// Shown while My measurements loads [B]

export default function Loading() {
  return (
    <div role="status" className="mx-auto max-w-4xl space-y-6">
      <span className="sr-only">Loading your measurements…</span>
      <div aria-hidden="true" className="animate-pulse space-y-6 motion-reduce:animate-none">
        <div className="h-8 w-56 rounded-lg bg-gray-200" />
        <div className="h-96 space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="h-5 w-40 rounded bg-gray-200" />
          <div className="h-4 w-full rounded bg-gray-100" />
          <div className="h-4 w-5/6 rounded bg-gray-100" />
        </div>
      </div>
    </div>
  );
}
