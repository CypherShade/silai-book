// Password box with a button to show what was typed
//
//   <PasswordInput label="Password" error={errors.password?.message} {...register('password')} />
'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import Input, { type InputProps } from '@/components/ui/Input';

export default function PasswordInput({ className = '', ...rest }: Omit<InputProps, 'type'>) {
  const [shown, setShown] = useState(false);
  return (
    <div className={`relative [&_input]:pr-12 ${className}`}>
      <Input type={shown ? 'text' : 'password'} {...rest} />
      <button
        type="button"
        aria-label={shown ? 'Hide password' : 'Show password'}
        onClick={() => setShown((s) => !s)}
        className="absolute top-6 right-0 flex size-11 items-center justify-center rounded-xl text-gray-600 hover:text-brand-700"
      >
        <Icon name={shown ? 'eyeOff' : 'eye'} />
      </button>
    </div>
  );
}
