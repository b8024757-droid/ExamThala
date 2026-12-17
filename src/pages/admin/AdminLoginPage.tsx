import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, BookOpenCheck, Lock, ShieldAlert } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { adminLoginSchema } from '@/schemas/validation';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input } from '@/components/ui/Input';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import type { z } from 'zod';

type LoginValues = z.infer<typeof adminLoginSchema>;

export default function AdminLoginPage() {
  usePageSeo({
    title: 'Admin Console Sign In | ExamThala',
    description: 'Demonstration sign-in screen for the ExamThala editorial admin console.',
    noIndex: true,
  });

  const navigate = useNavigate();
  const { loginDemoAdmin } = useExamThalaStore();
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      email: 'admini@examthala.example',
      password: 'demo-password',
    },
  });

  const onSubmit = (values: LoginValues) => {
    setAuthError(null);
    if (values.password === 'wrongpass') {
      setAuthError('Simulated invalid credentials preview. Use demo-password or click Sign In.');
      return;
    }
    loginDemoAdmin(values.email);
    navigate('/admin');
  };

  return (
    <div className="grid min-h-screen bg-surface text-on-surface lg:grid-cols-12">
      <div className="hidden flex-col justify-between bg-deep-forest p-10 text-soft-ivory lg:col-span-6 lg:flex dark:bg-midnight-green">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-soft-ivory text-deep-forest">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-headline text-xl font-bold">ExamThala</div>
            <div className="text-xs text-sage-green">Internal Editorial &amp; CBT Console</div>
          </div>
        </div>

        <div className="space-y-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-sage-green">
            Editorial Governance
          </span>
          <h1 className="font-headline text-4xl font-bold leading-tight">
            Manage examinations, syllabi, PDF imports, and verified mock tests in one calm workspace.
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-soft-ivory/85">
            Changes published here immediately reflect across the ExamThala public portal during this browser session.
          </p>
        </div>

        <div className="rounded-xl border border-soft-mint/25 bg-midnight-green/60 p-4 text-xs text-soft-ivory/90">
          <strong>Demonstration Behavior Notice:</strong> This login screen demonstrates frontend UI validation and session entry only. Real authentication, JWT/session cookies, and RBAC enforcement require a backend service.
        </div>
      </div>

      <div className="flex flex-col justify-between p-6 sm:p-12 lg:col-span-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-xs font-semibold text-primary hover:underline">
            ← Return to Public Website
          </Link>
          <ThemeToggle compact />
        </div>

        <div className="mx-auto w-full max-w-md space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-lg border border-warning/40 bg-warning-container px-3 py-1.5 text-xs font-medium text-on-warning-container">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>Demonstration Access Only — Not Production Authentication</span>
            </div>
            <h2 className="mt-4 font-headline text-2xl font-bold text-on-surface">
              Sign in as Admini
            </h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Pre-filled demo staff credentials are ready below.
            </p>
          </div>

          {authError && (
            <div className="flex items-start gap-2 rounded-xl border border-error bg-error-container p-3 text-xs text-on-error-container">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <FieldLabel htmlFor="admin-email">Staff Email</FieldLabel>
              <Input id="admin-email" type="email" {...register('email')} />
              {errors.email && (
                <p className="mt-1 text-xs text-error">{errors.email.message}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="admin-password">Password</FieldLabel>
              <Input id="admin-password" type="password" {...register('password')} />
              {errors.password && (
                <p className="mt-1 text-xs text-error">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              <Lock className="h-4 w-4" />
              <span>Enter Admin Console</span>
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-4 text-xs text-on-surface-variant">
            <span>Demo State Previews:</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setValue('email', 'admini@examthala.example');
                  setValue('password', 'demo-password');
                  setAuthError(null);
                }}
                className="font-semibold text-primary hover:underline cursor-pointer"
              >
                Reset Valid Demo
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => setValue('password', 'wrongpass')}
                className="font-semibold text-warning hover:underline cursor-pointer"
              >
                Simulate Error
              </button>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-outline">
          ExamThala Editorial Console • Super Admin Profile: Admini (A)
        </p>
      </div>
    </div>
  );
}
