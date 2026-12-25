// Shown while "My work" loads [C]

export default function Loading() {
  return (
    <div role="status" className="flex-1 lg:flex">
      <span className="sr-only">Loading your work…</span>
      <div aria-hidden="true" className="animate-pulse space-y-4 p-4 motion-reduce:animate-none lg:w-96 lg:shrink-0 lg:bg-gray-100 lg:p-5">
        <div className="h-6 w-28 rounded-xl bg-gray-200" />
        <div className="h-10 w-44 rounded-xl bg-gray-200" />
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-28 rounded-3xl bg-white" />
        ))}
      </div>
      <div aria-hidden="true" className="hidden flex-1 animate-pulse p-8 motion-reduce:animate-none lg:block">
        <div className="h-[38rem] rounded-3xl bg-white" />
      </div>
    </div>
  );
}
