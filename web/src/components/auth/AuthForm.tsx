// The parts of the login and register forms
//
//   <AuthField label="Phone number" error={errors.phone?.message} {...register('phone')} />
//   <AuthField label="Password" type="password" ... />    gets a show/hide button
//   <AuthError>{error}</AuthError>
//   <AuthSubmit loading={isSubmitting}>Log in</AuthSubmit>
//   <AuthSwitch question="New to SilaiBook?" href="/register">Create account</AuthSwitch>
//
// Pill fields with the label inside: it moves up when the field is used.
'use client';

import Link from 'next/link';
import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import css from '@/app/landing.module.css';
import Icon from '@/components/ui/Icon';

export interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

export function AuthField({ label, error, hint, type = 'text', ref, ...rest }: AuthFieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  const note = error ?? hint;

  return (
    <div>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          type={isPassword && shown ? 'text' : type}
          // A space: lets the label know whether the field is empty.
          placeholder=" "
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={`peer h-15 w-full rounded-full border bg-white pt-4 pl-7 text-base text-plum-950 transition-colors focus:outline-2 focus:outline-offset-0 ${
            isPassword ? 'pr-14' : 'pr-7'
          } ${error ? 'border-red-600 focus:outline-red-600' : 'border-plum/35 hover:border-plum focus:outline-plum'}`}
          {...rest}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute top-2.5 left-7 text-xs font-medium text-plum-800 transition-all peer-placeholder-shown:top-[1.15rem] peer-placeholder-shown:text-base peer-focus:top-2.5 peer-focus:text-xs peer-autofill:top-2.5 peer-autofill:text-xs"
        >
          {label}
        </label>
        {isPassword && (
          <button
            type="button"
            aria-label={shown ? 'Hide password' : 'Show password'}
            onClick={() => setShown((s) => !s)}
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full text-plum-800 hover:bg-plum/10 focus-visible:outline-plum"
          >
            <Icon name={shown ? 'eyeOff' : 'eye'} />
          </button>
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 pl-7 text-sm ${error ? 'text-red-700' : 'text-plum-800'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-3xl bg-red-100 px-7 py-3 text-sm text-red-800">
      {children}
    </p>
  );
}

export function AuthSubmit({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      aria-busy={loading || undefined}
      className={`${css.caps} mt-3 flex h-15 w-full items-center justify-center gap-3 rounded-full bg-ember text-sm! font-bold! text-plum-950 shadow-lg shadow-ember/30 transition-colors hover:bg-ember-light focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-plum disabled:cursor-not-allowed disabled:opacity-70`}
    >
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** The way to the other form: a question between two seams, and an outlined button. */
export function AuthSwitch({ question, href, children }: { question: string; href: string; children: ReactNode }) {
  return (
    <div className="mt-8">
      <p className="flex items-center gap-4 text-plum-800">
        <span className="stitch flex-1 text-plum/40" aria-hidden="true" />
        {question}
        <span className="stitch flex-1 text-plum/40" aria-hidden="true" />
      </p>
      <Link
        href={href}
        className={`${css.caps} mt-5 flex h-15 w-full items-center justify-center rounded-full border-2 border-plum-950 text-sm! font-bold! text-plum-950 transition-colors hover:bg-plum-950 hover:text-linen-light focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-plum`}
      >
        {children}
      </Link>
    </div>
  );
}
