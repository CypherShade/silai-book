// How full a day is, drawn as a measuring tape
//
//   <TapeMeter value={4} max={10} label="Today: 4 of 10 pieces booked" />

export default function TapeMeter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : value > 0 ? 100 : 0;
  const full = pct >= 100;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      title={label}
      className="tape-marks relative h-4 overflow-hidden rounded bg-gray-100 [--tape-mark:var(--color-gray-300)]"
    >
      <div
        className={`tape-marks h-full transition-[width] duration-700 ease-sew ${
          full ? 'bg-red-600 [--tape-mark:#ffffff90]' : 'bg-tape-400 [--tape-mark:#352a6b99]'
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
