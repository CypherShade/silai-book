// The first letters of a name in a circle. The name is always written next to it.
//
//   <Initials name={customer.name} className="size-9 bg-lilac text-xs text-brand-800" />

export default function Initials({ name, className }: { name: string; className: string }) {
  const letters = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}>
      {letters}
    </span>
  );
}
