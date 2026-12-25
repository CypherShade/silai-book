// GarmentIcon
//
//   <GarmentIcon garment={item.garmentCode} />
//   <GarmentIcon garment={item.garmentName} />   where only the name is known
//
// A small line drawing of the garment in a tinted square. The name is always
// written next to it. Garment types the shop adds itself get the kameez.

const KAMEEZ = 'M16 6 10 9 5 21l4 2 4-8-1 23h16l-1-23 4 8 4-2-5-12-6-3q-4 4-8 0ZM20 9v10';

const DRAWINGS: Record<string, string> = {
  shalwar_kameez: 'M16 4 11 6 6 17l3.5 1.5L13 12l-1 16h16l-1-16 3.5 6.5L34 17 29 6l-5-2q-4 4-8 0ZM20 7v7M14 28l-2 9h6l2-7 2 7h6l-2-9',
  kurta: KAMEEZ,
  waistcoat: 'M14 5 11 9q3 6-1 9v14l9 4 1-2 1 2 9-4V18q-4-3-1-9l-3-4-6 11ZM20 16v18M23 21v.1M23 26v.1M13 25h4',
  pant: 'M12 5h16l3 31h-8l-3-20-3 20H9ZM12 10h16M20 10v6',
  ladies_suit: 'M16 5 11 8 7 18l4 2 3-6 1 5-5 17h20l-5-17 1-5 3 6 4-2-4-10-5-3q-4 7-8 0ZM13 32h14',
  sherwani: 'M16 5 10 8 6 24l4 1 3-9-1 21h16l-1-21 3 9 4-1-4-16-6-3h-8ZM16 5v4h8V5M20 9v28M23 14v.1M23 19v.1M23 24v.1',
};

/** "Ladies' Suit" and 'ladies_suit' -> 'ladies_suit' */
const slug = (garment: string) => garment.toLowerCase().replace(/['’]/g, '').replace(/[^a-z]+/g, '_');

export default function GarmentIcon({ garment, className = 'size-11' }: { garment: string; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 40 42" className="size-[72%]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={DRAWINGS[slug(garment)] ?? KAMEEZ} />
      </svg>
    </span>
  );
}
