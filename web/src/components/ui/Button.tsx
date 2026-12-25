// Button [A]
//
//   <Button>Save</Button>
//   <Button variant="secondary" size="sm" onClick={...}>Cancel</Button>
//   <Button type="submit" loading={isSubmitting}>Log in</Button>
//
// A link that looks like a button:
//   <Link href="/owner/orders/new" className={buttonClass()}>New order</Link>
//   <a href={slipUrl} className={buttonClass('secondary', 'sm')}>View slip</a>

import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-tape-400 text-brand-900 hover:bg-ember-light focus-visible:outline-brand-600',
  secondary: 'border border-gray-300 bg-white text-gray-900 hover:border-brand-400 hover:bg-brand-50 focus-visible:outline-brand-600',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600',
  ghost: 'text-gray-700 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-brand-600',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
};

/** The classes of a button, for links. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md'): string {
  return [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,border-color,transform] active:scale-[0.98]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100',
    VARIANTS[variant],
    SIZES[size],
  ].join(' ');
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
  fullWidth?: boolean;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={[buttonClass(variant, size), fullWidth ? 'w-full' : '', className].join(' ')}
      {...rest}
    >
      {loading && (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
