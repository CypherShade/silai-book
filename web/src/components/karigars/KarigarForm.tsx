// Add a karigar / edit a karigar (Client Component) [C]
//
//   <KarigarForm />                                 POST /api/karigars
//   <KarigarForm karigar={karigar} onDone={...} />  PATCH /api/karigars/:id
//
// Uses the same Zod schemas as the Route Handlers. When editing, an empty
// password box means "keep the old password".

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import PasswordInput from '@/components/ui/PasswordInput';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import {
  createKarigarSchema,
  updateKarigarSchema,
  type CreateKarigarInput,
  type Karigar,
} from '@/lib/validators/karigar';

export default function KarigarForm({ karigar, onDone }: { karigar?: Karigar; onDone?: () => void }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateKarigarInput>({
    resolver: zodResolver((karigar ? updateKarigarSchema : createKarigarSchema) as typeof createKarigarSchema),
    defaultValues: { name: karigar?.name ?? '', phone: karigar?.phone ?? '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      if (karigar) {
        await api.patch(`/karigars/${karigar.id}`, values);
        onDone?.();
      } else {
        await api.post('/karigars', values);
        reset();
        setMessage({ tone: 'ok', text: `${values.name} can now log in with ${values.phone}.` });
      }
      router.refresh(); // re-runs the Server Component page with the new data
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PHONE_TAKEN') setError('phone', { message: err.message });
      else setMessage({ tone: 'error', text: errorMessage(err) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start">
      <Input label="Name" autoComplete="off" error={errors.name?.message} {...register('name')} />
      <Input
        label="Phone"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="03001234567"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <PasswordInput
        label={karigar ? 'New password' : 'Password'}
        autoComplete="new-password"
        hint={karigar ? 'Leave empty to keep the old one' : 'At least 8 characters'}
        error={errors.password?.message}
        {...register('password', { setValueAs: (v: string) => (karigar && v === '' ? undefined : v) })}
      />
      <div className="flex gap-2 sm:pt-6">
        <Button type="submit" loading={isSubmitting}>
          {karigar ? 'Save' : 'Add karigar'}
        </Button>
        {onDone && (
          <Button variant="secondary" onClick={onDone}>
            Close
          </Button>
        )}
      </div>
      {message && (
        <p
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={`text-sm sm:col-span-4 ${message.tone === 'ok' ? 'text-thread-700' : 'text-red-600'}`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
