// Give a customer the shop added their first password (Client Component) [A + B]
//
//   <CustomerLogin customerId={c.id} name={c.name} phone={c.phone} hasLogin={!c.isWalkIn} />
//
// Shown only while the customer cannot log in. POST /api/customers/:id/login

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import PasswordInput from '@/components/ui/PasswordInput';
import { api, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';
import { firstPasswordSchema, type FirstPasswordInput } from '@/lib/validators/auth';

export interface CustomerLoginProps {
  customerId: number;
  name: string;
  phone: string;
  hasLogin: boolean;
}

export default function CustomerLogin({ customerId, name, phone, hasLogin }: CustomerLoginProps) {
  const { refresh } = useRefresh();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FirstPasswordInput>({ resolver: zodResolver(firstPasswordSchema), defaultValues: { password: '' } });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await api.post(`/customers/${customerId}/login`, values);
      setDone(true);
      refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  });

  if (hasLogin && !done) return null;

  const message = `Assalam o alaikum ${name}! You can now follow your orders on SilaiBook. Log in with your number ${phone}.`;
  const copy = async () => {
    await navigator.clipboard.writeText(message).then(
      () => setCopied(true),
      () => setError('Copying did not work. Please write the message yourself.'),
    );
  };

  return (
    <section aria-label="Login" className={`relative rounded-3xl p-3 transition-colors duration-500 ${done ? 'bg-thread-100' : 'bg-apricot'}`}>
      <div
        className={`flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border-2 border-dashed py-5 pr-5 pl-20 sm:pr-7 ${done ? 'border-thread-500' : 'border-tape-500'}`}
      >
        {/* The eyelet and string of a swing tag */}
        <svg viewBox="0 0 64 90" className="absolute top-0 left-4 h-[90px] w-16" fill="none" aria-hidden="true">
          <path d="M14 0c-4 22 4 34 18 44" className={done ? 'stroke-thread-600' : 'stroke-tape-500'} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="34" cy="50" r="12" className="fill-white stroke-brand-700" strokeWidth="3" />
          {done && <path d="m28.5 50.5 4 4 7-8.5" className="stroke-thread-600" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        <div className="min-w-0 flex-1 basis-64" role={done ? 'status' : undefined}>
          <h2 className="text-2xl text-gray-900">{done ? `${name} can log in now` : `${name} still has to call and ask`}</h2>
          <p className={`mt-1 text-sm ${done ? 'text-thread-900' : 'text-tape-900'}`}>
            {done
              ? 'Give them the password you chose. They can change it in My account.'
              : 'Give them a login, and they can see their suit and measurements on their own phone.'}
          </p>
        </div>
        {done ? (
          <Button variant="secondary" onClick={copy}>
            {copied ? 'Message copied' : 'Copy a message for them'}
          </Button>
        ) : (
          !open && <Button onClick={() => setOpen(true)}>Give a login</Button>
        )}
        {open && !done && (
          <form onSubmit={onSubmit} noValidate className="basis-full animate-open">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-sm font-semibold text-gray-800">They log in with</p>
                <p className="flex h-11 items-center font-display text-2xl text-gray-900 lining-nums tabular-nums">{phone}</p>
              </div>
              <PasswordInput
                label="First password"
                autoComplete="new-password"
                hint="At least 8 characters. They can change it later."
                error={errors.password?.message}
                {...register('password')}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="submit" loading={isSubmitting}>
                Give this login
              </Button>
              <Button variant="secondary" disabled={isSubmitting} onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
        {error && (
          <p role="alert" className="basis-full text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
