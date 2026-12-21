import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/services/authApi';
import { ApiError } from '@/services/apiClient';
import { usePageSeo } from '@/hooks/usePageSeo';
import { acceptInvitationSchema, adminLoginSchema } from '@/schemas/validation';
import { getFirstAccessibleAdminRoute } from '@/utils/rbac';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input } from '@/components/ui/Input';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';

type LoginValues = z.infer<typeof adminLoginSchema>;
type AcceptInviteValues = z.infer<typeof acceptInvitationSchema>;

interface LocationState {
  from?: string;
}

export default function AdminLoginPage() {
  usePageSeo({
    title: 'Admin Console Sign In | ExamThala',
    description: 'Secure staff authentication for the ExamThala editorial admin console.',
    noIndex: true,
  });

  const navigate = useNavigate();
  const location = useLocation();
  const {
    status,
    user,
    sessionMessage,
    backendUnavailable,
    restoreSession,
    login,
    clearSessionMessage,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'accept-invite'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'invite' || params.get('token') ? 'accept-invite' : 'login';
  });

  const [authError, setAuthError] = useState<string | null>(null);
  const [authCorrelationId, setAuthCorrelationId] = useState<string | null>(null);
  const [inviteSuccessMessage, setInviteSuccessMessage] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteCorrelationId, setInviteCorrelationId] = useState<string | null>(null);

  const requestedFrom = (location.state as LocationState | null)?.from;

  useEffect(() => {
    if (status === 'initializing') {
      void restoreSession();
    }
  }, [status, restoreSession]);

  useEffect(() => {
    if (status === 'authenticated' && user) {
      const target =
        requestedFrom && requestedFrom.startsWith('/admin') && requestedFrom !== '/admin/login'
          ? requestedFrom
          : getFirstAccessibleAdminRoute(user) || '/admin';
      navigate(target, { replace: true });
    }
  }, [status, user, requestedFrom, navigate]);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const initialToken = new URLSearchParams(location.search).get('token') || '';

  const inviteForm = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: {
      token: initialToken,
      password: '',
      confirmPassword: '',
    },
  });

  const onLoginSubmit = async (values: LoginValues) => {
    setAuthError(null);
    setAuthCorrelationId(null);
    setInviteSuccessMessage(null);
    clearSessionMessage();

    try {
      const signedInUser = await login({
        email: values.email,
        password: values.password,
      });
      const target =
        requestedFrom && requestedFrom.startsWith('/admin') && requestedFrom !== '/admin/login'
          ? requestedFrom
          : getFirstAccessibleAdminRoute(signedInUser) || '/admin';
      navigate(target, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.length > 0) {
          err.fieldErrors.forEach((fe) => {
            if (fe.field === 'email' || fe.field === 'password') {
              loginForm.setError(fe.field, { message: fe.message });
            }
          });
        }
        setAuthError(err.message);
        setAuthCorrelationId(err.correlationId);
      } else {
        setAuthError('Unable to sign in. Verify your connection and try again.');
      }
    }
  };

  const onAcceptInviteSubmit = async (values: AcceptInviteValues) => {
    setInviteError(null);
    setInviteCorrelationId(null);
    setInviteSuccessMessage(null);

    try {
      const activatedUser = await authApi.acceptInvitation({
        token: values.token.trim(),
        password: values.password,
      });
      inviteForm.reset({ token: '', password: '', confirmPassword: '' });
      loginForm.setValue('email', activatedUser.email);
      loginForm.setValue('password', '');
      setInviteSuccessMessage(
        `Account activated for ${activatedUser.displayName} (${activatedUser.email}). You can now sign in with your new password.`
      );
      setMode('login');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.length > 0) {
          err.fieldErrors.forEach((fe) => {
            if (fe.field === 'token' || fe.field === 'password') {
              inviteForm.setError(fe.field, { message: fe.message });
            }
          });
        }
        setInviteError(err.message);
        setInviteCorrelationId(err.correlationId);
      } else {
        setInviteError('Unable to accept invitation. Please verify the token and try again.');
      }
    }
  };

  return (
    <div className="grid min-h-screen bg-surface text-on-surface lg:grid-cols-12">
      <div className="hidden flex-col justify-between bg-deep-forest p-10 text-soft-ivory lg:col-span-6 lg:flex dark:bg-midnight-green">
        <div className="flex flex-col items-start gap-2.5">
          <BrandLogo
            variant="full"
            surface="on-dark"
            alt="ExamThala"
            className="h-24 w-auto"
          />
          <div className="text-xs font-medium text-sage-green">
            Internal Editorial &amp; CBT Console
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
            Role-based access is verified by the ExamThala Spring Boot API using short-lived in-memory JWT access tokens, rotating HttpOnly refresh cookies, and CSRF protection.
          </p>
        </div>

        <div className="rounded-xl border border-soft-mint/25 bg-midnight-green/60 p-4 text-xs leading-relaxed text-soft-ivory/90">
          <strong>Session Security Notice:</strong> Access tokens are kept strictly in browser memory and are never saved to localStorage. Production deployments should use a same-origin reverse proxy or same-site subdomains for cookie-based session renewal.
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
          <div className="space-y-3">
            <div className="lg:hidden">
              <BrandLogo
                variant="full"
                surface="auto"
                alt="ExamThala"
                className="h-20 w-auto"
              />
            </div>
            <div className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary-container/50 px-3 py-1.5 text-xs font-medium text-on-primary-container">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Authenticated Spring Boot Admin Access</span>
            </div>

            <div>
              <h2 className="font-headline text-2xl font-bold text-on-surface">
                {mode === 'login' ? 'Sign in to Admin Console' : 'Accept Staff Invitation'}
              </h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                {mode === 'login'
                  ? 'Enter your authorized ExamThala staff credentials.'
                  : 'Enter the single-use invitation token provided manually by your administrator and set a strong password.'}
              </p>
            </div>

            <div className="flex gap-2 border-b border-outline-variant pb-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setInviteError(null);
                  setInviteCorrelationId(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('accept-invite');
                  setAuthError(null);
                  setAuthCorrelationId(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'accept-invite'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Accept Invitation</span>
              </button>
            </div>
          </div>

          {status === 'initializing' && (
            <div className="flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low p-3 text-xs text-on-surface-variant">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Checking for an existing authenticated session...</span>
            </div>
          )}

          {backendUnavailable && (
            <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-container p-3 text-xs text-on-warning-container">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                The authentication API could not be reached. Ensure the Spring Boot backend is running and <code className="font-mono">VITE_API_BASE_URL</code> or the Vite dev proxy target is configured correctly.
              </span>
            </div>
          )}

          {sessionMessage && mode === 'login' && (
            <div className="flex items-start gap-2 rounded-xl border border-info/40 bg-info-container p-3 text-xs text-on-info-container">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{sessionMessage}</span>
            </div>
          )}

          {inviteSuccessMessage && mode === 'login' && (
            <div className="flex items-start gap-2 rounded-xl border border-success/40 bg-success-container p-3 text-xs text-on-success-container">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{inviteSuccessMessage}</span>
            </div>
          )}

          {mode === 'login' ? (
            <>
              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-error bg-error-container p-3 text-xs text-on-error-container"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <span>{authError}</span>
                    {authCorrelationId && (
                      <div className="font-mono text-[11px] opacity-80">
                        Reference ID: {authCorrelationId}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                <div>
                  <FieldLabel htmlFor="admin-email">Staff Email</FieldLabel>
                  <Input
                    id="admin-email"
                    type="email"
                    autoComplete="username"
                    placeholder="name@examthala.org"
                    {...loginForm.register('email')}
                  />
                  {loginForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-error">
                      {loginForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="admin-password">Password</FieldLabel>
                  <Input
                    id="admin-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    {...loginForm.register('password')}
                  />
                  {loginForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-error">
                      {loginForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={loginForm.formState.isSubmitting}
                >
                  {loginForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>
                    {loginForm.formState.isSubmitting ? 'Signing In...' : 'Sign In'}
                  </span>
                </Button>
              </form>
            </>
          ) : (
            <>
              {inviteError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-error bg-error-container p-3 text-xs text-on-error-container"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <span>{inviteError}</span>
                    {inviteCorrelationId && (
                      <div className="font-mono text-[11px] opacity-80">
                        Reference ID: {inviteCorrelationId}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <form
                onSubmit={inviteForm.handleSubmit(onAcceptInviteSubmit)}
                className="space-y-4"
              >
                <div>
                  <FieldLabel htmlFor="invite-token">Single-Use Invitation Token</FieldLabel>
                  <Input
                    id="invite-token"
                    type="text"
                    autoComplete="off"
                    placeholder="Paste the token shared by your Super Admin"
                    {...inviteForm.register('token')}
                  />
                  {inviteForm.formState.errors.token && (
                    <p className="mt-1 text-xs text-error">
                      {inviteForm.formState.errors.token.message}
                    </p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="invite-password">New Password</FieldLabel>
                  <Input
                    id="invite-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Minimum 12 chars with upper, lower, digit, symbol"
                    {...inviteForm.register('password')}
                  />
                  {inviteForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-error">
                      {inviteForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="invite-confirm">Confirm New Password</FieldLabel>
                  <Input
                    id="invite-confirm"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    {...inviteForm.register('confirmPassword')}
                  />
                  {inviteForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-xs text-error">
                      {inviteForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={inviteForm.formState.isSubmitting}
                >
                  {inviteForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>
                    {inviteForm.formState.isSubmitting
                      ? 'Activating Account...'
                      : 'Activate Staff Account'}
                  </span>
                </Button>
              </form>

              <p className="text-xs leading-relaxed text-on-surface-variant">
                Invitations are issued manually out-of-band. Automated email delivery is not configured on the backend.
              </p>
            </>
          )}
        </div>

        <p className="text-center text-xs text-outline">
          ExamThala Editorial Console • Authoritative RBAC enforced by Spring Boot API
        </p>
      </div>
    </div>
  );
}
