'use client';
import { PasswordField, TextField } from '@/components/ui/Field';
import { emailProblem, normalizeEmail, useFieldErrors } from '@/lib/use-field-errors';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { safeNext } from '@/lib/mode';
import { useAuth } from '@/lib/auth-context';
import { isStaff } from '@/lib/admin-access';
import styles from '../Auth.module.css';
import { AuthBrandPanel } from '../AuthBrandPanel';

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get('next'));
  const autoRsvp = searchParams.get('autoRsvp') === '1';

  const { signIn, ready } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = useFieldErrors(
    { email, password },
    {
      email: (value) => emailProblem(value),
      password: (value) => (value ? null : 'Enter your password.'),
    },
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!fields.validateAll(e.currentTarget)) return;
    setIsLoading(true);
    try {
      const me = await signIn({ email: normalizeEmail(email), password });
      // Staff with no explicit destination land on their queues, not the student feed.
      const destination = !searchParams.get('next') && isStaff(me.role) ? '/admin' : nextUrl;
      const target = autoRsvp
        ? `${destination}${destination.includes('?') ? '&' : '?'}autoRsvp=1`
        : destination;
      router.push(target);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className={styles.authCard}>
      <div className={styles.brandHeader}>
        <Link href="/" className={styles.brandLockup}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.svg" alt="" className={styles.brandIcon} />
          <span>CampusPulse</span>
        </Link>
      </div>

      <h1 className={styles.authTitle}>Welcome back</h1>
      <p className={styles.authSubtitle}>
        {autoRsvp
          ? 'Sign in to lock in your free RSVP and save your offline QR pass.'
          : 'Sign in to access your offline QR tickets and campus feed.'}
      </p>

      {error ? (
        <div role="alert" className={styles.errorBanner}>
          {error}
        </div>
      ) : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          label={
            <>
              <span>Student or Personal Email</span>
            </>
          }
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@stu.ui.edu.ng"
          error={fields.errors.email}
          {...fields.blurProps('email')}
        />

        <PasswordField
          label={
            <>
              <span>Password</span>
            </>
          }
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.errors.password}
          {...fields.blurProps('password')}
        />

        <Button type="submit" fullWidth size="lg" isLoading={isLoading} disabled={!ready}>
          Sign in
        </Button>
      </form>

      <p className={styles.switchRow}>
        New to CampusPulse?{' '}
        <Link href={`/sign-up?${searchParams.toString()}`}>Create an account</Link>
      </p>
    </div>
  );
}

export default function SignInPage() {
  return (
    <main className={styles.authPage}>
      <AuthBrandPanel />
      <Suspense fallback={null}>
        <SignInForm />
      </Suspense>
    </main>
  );
}
