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
import css from '@/app/landing.module.css';
import { AuthError, AuthField, AuthSubmit } from '@/components/auth/AuthForm';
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
      <h1 className={`${css.display} text-center text-5xl`}>Create account</h1>
      <p className="mt-3 mb-9 text-center text-plum-800">
        or{' '}
        <Link href="/login" className="font-semibold text-plum-950 underline decoration-ember decoration-2 underline-offset-4">
          log in
        </Link>
      </p>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && (
          <AuthError>{error}</AuthError>
        )}
        <AuthField label="Full name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <AuthField
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          hint="Like 03001234567"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <AuthField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <AuthField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <AuthSubmit loading={isSubmitting}>
          Create account
        </AuthSubmit>
      </form>
    </>
  );
}
