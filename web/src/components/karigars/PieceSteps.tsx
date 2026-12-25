// Cutting -> Stitching -> Ready, with the step the piece is at now [C]
//
//   <PieceSteps status={piece.status} />
//
// Each step has a drawing and a word, so it never relies on colour alone.

import Icon from '@/components/ui/Icon';

const MACHINE = 'M3 20h18M5 20v-4h14v4M19 16V6H7a3 3 0 0 0-3 3v2h5v-1h5v6M6.5 11v3M16.5 9v.1M9 6V3.5h3V6';
const HANGER = 'M9.5 6.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.8-1.1 1.8L3.5 16c-1 .7-.6 2 .6 2h15.8c1.2 0 1.6-1.3.6-2L12 10.5';

function Drawing({ step }: { step: string }) {
  if (step === 'Cutting') return <Icon name="scissors" className="size-5" />;
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={step === 'Stitching' ? MACHINE : HANGER} />
    </svg>
  );
}

const STEPS = ['Cutting', 'Stitching', 'Ready'];

/** How many steps are done. The next one is "now", unless the work has not started. */
const DONE: Record<string, number> = { booked: 0, cutting: 0, stitching: 1, alteration_requested: 1, ready: 3 };

export default function PieceSteps({ status }: { status: string }) {
  const done = DONE[status] ?? 0;
  const started = status !== 'booked';

  return (
    <ol className="grid grid-cols-3 text-center" aria-label="Steps">
      {STEPS.map((step, i) => {
        const isDone = i < done;
        const isNow = started && i === done;
        const isNext = i === done + (started ? 1 : 0);
        const words = isDone ? 'Done' : isNow ? (status === 'alteration_requested' ? 'Needs changes' : 'You are here') : isNext ? 'Next' : 'Later';
        return (
          <li key={step} aria-current={isNow ? 'step' : undefined} className="relative">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-5 right-[calc(50%+2rem)] left-[calc(-50%+2rem)] h-1 rounded-full ${i <= done ? 'bg-thread-500' : 'bg-gray-200'}`}
              />
            )}
            <span
              className={`mx-auto mb-1 flex size-11 items-center justify-center rounded-full border-2 ${
                isDone
                  ? 'border-thread-500 bg-thread-500 text-white'
                  : isNow
                    ? 'border-brand-700 bg-brand-700 text-white ring-4 ring-lilac'
                    : 'border-gray-300 bg-white text-gray-600'
              }`}
            >
              {isDone ? <Icon name="check" className="size-5" /> : <Drawing step={step} />}
            </span>
            <span className={`block text-sm leading-tight ${isNow ? 'font-bold text-gray-900' : isDone ? 'font-semibold text-thread-700' : 'font-semibold text-gray-600'}`}>
              {step}
            </span>
            <span className={`block text-xs ${isNow ? 'font-semibold text-brand-700' : isDone ? 'text-thread-700' : 'text-gray-600'}`}>{words}</span>
          </li>
        );
      })}
    </ol>
  );
}
