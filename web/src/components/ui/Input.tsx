// Input [A]
//
// Labelled input with an error message. Works with React Hook Form:
//
//   <Input label="Phone" inputMode="tel" error={errors.phone?.message} {...register('phone')} />

//
// Selects and textareas use the same look: <select className={fieldClass}>.

import { useId, type InputHTMLAttributes, type Ref } from 'react';

const BOX =
  'block w-full rounded-xl border bg-white text-base text-gray-900 transition-colors placeholder:text-gray-400 sm:text-sm ' +
  'focus:outline-2 focus:outline-offset-0 disabled:opacity-60';
const BORDER = 'border-gray-300 hover:border-brand-400 focus:outline-brand-600';

/** The look of every input and select. 16px text on phones, so iOS does not zoom in. */
export const fieldClass = `${BOX} ${BORDER} h-11 px-3`;
export const textareaClass = `${BOX} ${BORDER} px-3 py-2`;

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

export default function Input({ label, error, hint, id, className = '', ref, ...rest }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1 block text-sm font-semibold text-gray-800">
        {label}
      </label>
      <input
        id={inputId}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={error ? `${BOX} h-11 border-red-500 px-3 focus:outline-red-500` : fieldClass}
        {...rest}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-gray-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
