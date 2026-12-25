// Login page [A]
'use client';

import Link from 'next/link';
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import css from '@/app/landing.module.css';
import { AuthError, AuthField, AuthSubmit } from '@/components/auth/AuthForm';
import { loginSchema, ROLE_HOME, type LoginInput } from '@/lib/validators/auth';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearAuthError, login } from '@/store/authSlice';

/** Only follow ?next= to a page on this site (no //evil.com or https://...). */
function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : null;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const error = useAppSelector((s) => s.auth.error);

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await dispatch(login(values));
    if (login.fulfilled.match(result)) {
      router.replace(safeNext(searchParams.get('next')) ?? ROLE_HOME[result.payload.role]);
      router.refresh(); // re-render server layouts with the new cookie
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && (
        <AuthError>{error}</AuthError>
      )}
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
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <AuthSubmit loading={isSubmitting}>
        Log in
      </AuthSubmit>
    </form>
  );
}

export default function LoginPage() {
  return (
    <>
      <h1 className={`${css.display} text-center text-5xl`}>Log in</h1>
      <p className="mt-3 mb-9 text-center text-plum-800">
        or{' '}
        <Link href="/register" className="font-semibold text-plum-950 underline decoration-ember decoration-2 underline-offset-4">
          create an account
        </Link>
      </p>
      {/* useSearchParams needs a Suspense boundary */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
