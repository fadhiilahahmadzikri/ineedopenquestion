'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createSupabaseBrowserClient } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useZodValidationPipeline } from '@/shared/model';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { adminLoginPipeline } from '../model/login-schema';

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validation = useZodValidationPipeline(adminLoginPipeline, { email, password });

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    const res = validation.submit({ email, password });
    if (!res.ok || !res.data) {
      toast.error(res.firstError ?? 'Periksa email dan kata sandi Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: res.data.email,
        password: res.data.password,
      });
      if (error) {
        toast.error('Email atau kata sandi tidak cocok.');
        setSubmitting(false);
        return;
      }
      toast.success('Berhasil masuk ke panel admin.');
      router.push(PAGE_ROUTES.ADMIN_HOME);
      router.refresh();
    } catch {
      toast.error('Gagal masuk. Periksa kembali koneksi Anda.');
      setSubmitting(false);
    }
  }

  const emailError = validation.getError('email');
  const passwordError = validation.getError('password');

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Masuk Admin</CardTitle>
        <CardDescription>Khusus pengelola wawancara terdaftar.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <FieldGroup>
            <Field data-invalid={Boolean(emailError)}>
              <FieldLabel htmlFor="admin-email">Email</FieldLabel>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={Boolean(emailError) || undefined}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => validation.touch('email')}
              />
              <FieldError errors={emailError ? [{ message: emailError }] : undefined} />
            </Field>
            <Field data-invalid={Boolean(passwordError)}>
              <FieldLabel htmlFor="admin-password">Kata Sandi</FieldLabel>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                aria-invalid={Boolean(passwordError) || undefined}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => validation.touch('password')}
              />
              <FieldError errors={passwordError ? [{ message: passwordError }] : undefined} />
            </Field>
          </FieldGroup>
          <Button type="submit" disabled={submitting} className="h-10 w-full">
            {submitting ? <Spinner data-icon="inline-start" /> : null}
            Masuk
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
