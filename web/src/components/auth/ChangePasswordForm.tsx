// Change your own password (Client Component) [A]
//
// Used by the owner (Settings), the customer (My account) and the karigar (My profile).
// PATCH /api/auth/password asks for the current password first.

'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import FormMessage, { type Message } from '@/components/ui/FormMessage';
import SeamStrength from '@/components/auth/SeamStrength';
import PasswordInput from '@/components/ui/PasswordInput';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import { changePasswordSchema, type ChangePasswordInput } from '@/lib/validators/auth';

export default function ChangePasswordForm() {
  const [message, setMessage] = useState<Message>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const newPassword = useWatch({ control, name: 'newPassword' });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      await api.patch('/auth/password', values);
      reset();
      setMessage({ ok: true, text: 'Password changed. Use the new one next time you log in.' });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_PASSWORD') setError('currentPassword', { message: err.message });
      else setMessage({ ok: false, text: errorMessage(err) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <PasswordInput
        label="Current password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <PasswordInput
        label="New password"
        autoComplete="new-password"
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <SeamStrength password={newPassword} />
      <Button type="submit" loading={isSubmitting}>
        Change password
      </Button>
      <FormMessage message={message} />
    </form>
  );
}
