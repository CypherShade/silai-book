// How strong a new password is, shown as a seam being sewn [A]
//
//   <SeamStrength password={watch('newPassword')} />
//
// A longer password with mixed characters sews more stitches. It is a hint
// only: the rule itself (at least 8 characters) is in the Zod schema.

const LABELS = ['Type a password to start the seam', 'Loose stitch, needs 8 characters', 'Holds, but longer is stronger', 'Strong stitch', 'Double stitched, very strong'];

function strength(password: string): number {
  if (!password) return 0;
  if (password.length < 8) return 1;
  const mixed = /[a-z]/i.test(password) && /[^a-z]/i.test(password);
  if (password.length >= 14 && mixed) return 4;
  return password.length >= 11 || (mixed && password.length >= 10) ? 3 : 2;
}

export default function SeamStrength({ password }: { password: string }) {
  const level = strength(password);
  const colour = level <= 1 ? 'text-red-500' : level === 2 ? 'text-tape-400' : 'text-thread-500';
  return (
    <div>
      <div className="relative mr-7 h-6" aria-hidden="true">
        <div className="stitch absolute inset-x-0 top-2.5 text-gray-300" />
        <div className="absolute top-2.5 left-0 h-[3px] transition-[width] duration-500 ease-sew" style={{ width: `${level * 25}%` }}>
          <div className={`stitch ${colour}`} />
          <svg viewBox="0 0 30 24" className="absolute -top-[11px] -right-6 h-6 w-[30px]">
            <path d="M1 13.5 24 9q5 0 4 3t-5 2Z" className="fill-brand-700" />
            <circle cx="24" cy="11.7" r="1.3" fill="#fff" />
          </svg>
        </div>
      </div>
      <p aria-live="polite" className="text-sm text-gray-700">
        {LABELS[level]}
      </p>
    </div>
  );
}
