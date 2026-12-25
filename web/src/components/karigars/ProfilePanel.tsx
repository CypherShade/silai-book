// The karigar edits their own name, phone and password (Client Component) [C]
//
// Name and phone:  PATCH /api/karigars/me    (always the logged-in karigar)
// Password:        PATCH /api/auth/password  (ChangePasswordForm, shared by every role)

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import ChangePasswordForm from '@/components/auth/ChangePasswordForm';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import FormMessage, { type Message } from '@/components/ui/FormMessage';
import { useRefresh } from '@/lib/useRefresh';
import type { PublicUser } from '@/lib/validators/auth';
import { updateProfileSchema, type KarigarProfile, type UpdateProfileInput } from '@/lib/validators/karigar';
import { useAppDispatch } from '@/store';
import { setUser } from '@/store/authSlice';

function DetailsForm({ profile }: { profile: KarigarProfile }) {
  const dispatch = useAppDispatch();
  const { refresh } = useRefresh();
  const [message, setMessage] = useState<Message>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileInput>({ resolver: zodResolver(updateProfileSchema), defaultValues: profile });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      const { user } = await api.patch<{ user: PublicUser }>('/karigars/me', values);
      dispatch(setUser(user));
      reset({ name: user.name, phone: user.phone });
      setMessage({ ok: true, text: `Saved. Log in with ${user.phone}.` });
      refresh();
    } catch (err) {
      // DUPLICATE: someone else took the number at the same moment.
      if (err instanceof ApiError && (err.code === 'PHONE_TAKEN' || err.code === 'DUPLICATE')) {
        setError('phone', { message: 'Another account already uses this phone number.' });
      } else setMessage({ ok: false, text: errorMessage(err) });
    }
  });

  return (
    <Card title="Name and phone">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          hint="You log in with this number"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <Button type="submit" loading={isSubmitting}>
          Save
        </Button>
        <FormMessage message={message} />
      </form>
    </Card>
  );
}

export default function ProfilePanel({ profile }: { profile: KarigarProfile }) {
  return (
    <div className="space-y-5">
      <h2 className="text-3xl text-gray-900">My profile</h2>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <DetailsForm profile={profile} />
        <Card title="Change password">
          <ChangePasswordForm />
        </Card>
      </div>
    </div>
  );
}
