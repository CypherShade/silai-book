// Register page [A]
//
// Customer self-registration. Owner and karigar accounts are created by the owner.
'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import PasswordInput from '@/components/ui/PasswordInput';
import { registerSchema, ROLE_HOME } from '@/lib/validators/auth';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearAuthError, register as registerUser } from '@/store/authSlice';

// The form adds "confirm password"; the API only receives registerSchema's fields.
const formSchema = registerSchema
  .extend({ confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const error = useAppSelector((s) => s.auth.error);

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', phone: '', password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ name, phone, password }) => {
    const result = await dispatch(registerUser({ name, phone, password }));
    if (registerUser.fulfilled.match(result)) {
      router.replace(ROLE_HOME[result.payload.role]);
      router.refresh();
    }
  });

  return (
    <>
      <h1 className="text-3xl font-semibold text-gray-900">Create your account</h1>
      <p className="mt-1 mb-7 text-gray-600">See your orders and measurements from your phone.</p>

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <Input label="Full name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="03001234567"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
          Create account
        </Button>
      </form>

      <p className="mt-7 text-sm text-gray-600">
        Already registered?{' '}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}
