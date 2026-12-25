// Where to measure
//
//   <MeasurementGuide garmentCode="kurta" fieldKey="chest" label="Chest" />
//
// A figure beside the measurement inputs. While an input has the focus, a tape
// is drawn on the figure where that measurement goes, with one line of help.
// Fields a shop added itself have no drawing: only their name is shown.

interface Spot {
  /** The tape on the 160 x 300 figure. */
  path: string;
  help: string;
}

const AROUND: Record<string, Spot> = {
  collar: { path: 'M66 56 Q80 66 94 56', help: 'Around the base of the neck, with room for one finger.' },
  shoulder: { path: 'M46 68 H114', help: 'Straight across the back, from one shoulder point to the other.' },
  chest: { path: 'M52 100 Q80 110 108 100', help: 'Around the fullest part, under the arms. Keep the tape level.' },
  armhole: { path: 'M46 68 Q38 86 52 96', help: 'Around the arm where it joins the shoulder.' },
  waist: { path: 'M54 132 Q80 141 106 132', help: 'Around the natural waist, without pulling the tape tight.' },
  hip: { path: 'M51 162 Q80 172 109 162', help: 'Around the widest part of the hips.' },
  sleeve: { path: 'M46 68 L26 158', help: 'From the shoulder point down to the wrist.' },
  cuff: { path: 'M19 154 L33 158', help: 'Around the wrist, as loose as the cuff should be.' },
  thigh: { path: 'M52 190 Q64 196 77 190', help: 'Around the fullest part of the thigh.' },
  knee: { path: 'M55 224 Q65 229 76 224', help: 'Around the knee, with the leg straight.' },
  bottom: { path: 'M57 276 Q66 281 75 276', help: 'The opening of the trouser leg at the ankle.' },
  pancha: { path: 'M57 276 Q66 281 75 276', help: 'The opening of the shalwar at the ankle.' },
};

const LEG: Spot = { path: 'M116 132 V278', help: 'From the waist down to the ankle.' };
const body = (to: number, help: string): Spot => ({ path: `M92 60 V${to}`, help });

function spotFor(garmentCode: string, key: string): Spot | null {
  if (key === 'shalwar_length' || key === 'trouser_length') return LEG;
  if (key === 'kameez_length' || key === 'shirt_length') return body(206, 'From the top of the shoulder down to the hem.');
  if (key === 'length') {
    if (garmentCode === 'pant') return LEG;
    if (garmentCode === 'waistcoat') return body(156, 'From the top of the shoulder to just below the waist.');
    return body(206, 'From the top of the shoulder down to the hem.');
  }
  return AROUND[key] ?? null;
}

export default function MeasurementGuide({ garmentCode, fieldKey, label }: { garmentCode: string; fieldKey: string | null; label: string | null }) {
  const spot = fieldKey ? spotFor(garmentCode, fieldKey) : null;
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-3 lg:flex-col lg:items-start">
      <svg viewBox="0 0 160 300" className="h-28 w-auto shrink-0 lg:mx-auto lg:h-72" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g className="fill-brand-50 stroke-brand-300" strokeWidth="2.5">
          <circle cx="80" cy="28" r="17" />
          <path d="M58 170 L52 278 H77 L80 196 L83 278 H108 L102 170Z" />
          <path d="M68 52 Q80 62 92 52 L114 66 L138 154 L122 160 L108 104 L106 132 L111 206 H49 L54 132 L52 104 L38 160 L22 154 L46 66Z" />
        </g>
        <path d="M80 60 V92" className="stroke-brand-300" strokeWidth="2.5" />
        {spot && <path key={spot.path} d={spot.path} pathLength={1} strokeDasharray={1} strokeWidth="6" className="animate-draw stroke-tape-400" />}
      </svg>
      <p className="text-sm text-gray-700" aria-live="polite">
        {label ? (
          <>
            <strong className="block font-semibold text-gray-900">{label}</strong>
            {spot?.help ?? 'Measure this the way your shop usually does.'}
          </>
        ) : (
          'Tap a measurement to see where it goes on the body.'
        )}
      </p>
    </div>
  );
}
