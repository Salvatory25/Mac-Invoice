import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { refreshContext } = useAuth();
  const prefillEmail =
    searchParams.get('email') ||
    (location.state as { email?: string } | null)?.email ||
    '';
  const [serverError, setServerError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: prefillEmail },
  });

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    if (!isSupabaseConfigured) {
      setServerError(
        'Supabase credentials are not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.'
      );
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: values.email.trim(),
      password: values.password,
      options: {
        data: { full_name: values.fullName.trim() },
        emailRedirectTo: `${window.location.origin}/onboarding`,
      },
    });

    if (error) {
      setServerError(error.message);
      return;
    }

    if (data.session) {
      // Accept any pending team invitations before routing so invited staff land in their workspace
      await refreshContext();
      const { data: memberships } = await supabase
        .from('business_memberships')
        .select('id')
        .eq('user_id', data.session.user.id)
        .eq('status', 'active')
        .limit(1);

      if (memberships && memberships.length > 0) {
        navigate('/app/dashboard', { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
    } else {
      setVerificationSent(true);
    }
  };

  const handleGoogleSignUp = async () => {
    setServerError(null);
    if (!isSupabaseConfigured) {
      setServerError('Supabase is not configured yet.');
      return;
    }
    setOauthLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/onboarding` },
    });
    if (error) {
      setServerError(error.message);
      setOauthLoading(false);
    }
  };

  return (
    <AuthSplitShell
      heroTitle="Let's Get Started"
      heroDescription="Create your Mac-Invoice workspace in under two minutes. Enjoy a 14-day free trial with unlimited invoices, quotations, payments, and AI insights."
    >
      <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="text-2xl font-bold tracking-tight text-white">Sign up</h2>

          {verificationSent ? (
            <div className="mt-6 rounded-lg border border-[#a3d929]/30 bg-[#a3d929]/10 p-4 text-sm text-neutral-100">
              <p className="font-semibold text-[#a3d929]">Check your email</p>
              <p className="mt-1 text-xs leading-relaxed">
                We have sent a verification link to your email address. Confirm your email to
                continue to business onboarding.
              </p>
            </div>
          ) : (
            <>
              {serverError ? (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
                >
                  {serverError}
                </div>
              ) : null}

              <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5">
                <div>
                  <input
                    type="text"
                    placeholder="Your name"
                    autoComplete="name"
                    aria-label="Your name"
                    className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
                    {...register('fullName')}
                  />
                  {errors.fullName ? (
                    <p className="mt-1 text-xs text-red-400">{errors.fullName.message}</p>
                  ) : null}
                </div>

                <div>
                  <input
                    type="email"
                    placeholder="Your Email"
                    autoComplete="email"
                    aria-label="Your Email"
                    className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
                    {...register('email')}
                  />
                  {errors.email ? (
                    <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>
                  ) : null}
                </div>

                <div>
                  <input
                    type="password"
                    placeholder="Create Password"
                    autoComplete="new-password"
                    aria-label="Create Password"
                    className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
                    {...register('password')}
                  />
                  {errors.password ? (
                    <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>
                  ) : null}
                </div>

                <div>
                  <input
                    type="password"
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    aria-label="Repeat password"
                    className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
                    {...register('confirmPassword')}
                  />
                  {errors.confirmPassword ? (
                    <p className="mt-1 text-xs text-red-400">{errors.confirmPassword.message}</p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-[#a3d929] py-3 text-sm font-semibold text-neutral-950 shadow-lg shadow-[#a3d929]/15 transition-colors hover:bg-[#b5e644] disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Sign up
                </button>
              </form>

              <p className="mt-4 text-center text-[11px] text-neutral-500">
                By signing up you agree to our{' '}
                <Link to="/terms" className="underline hover:text-neutral-300">
                  Terms
                </Link>{' '}
                &amp;{' '}
                <Link to="/privacy" className="underline hover:text-neutral-300">
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          )}

          <p className="mt-5 text-center text-xs text-neutral-400">
            Already a Member?{' '}
            <Link to="/login" className="font-semibold text-[#a3d929] hover:underline">
              Sign in here
            </Link>
          </p>
        </div>

        {/* Vertical OR Divider + Google OAuth */}
        <div className="flex items-center justify-center gap-4 sm:flex-col sm:pl-4">
          <div className="h-px flex-1 bg-white/15 sm:h-24 sm:w-px sm:flex-none" />
          <span className="text-[11px] font-semibold tracking-wider text-neutral-400">OR</span>
          <button
            type="button"
            disabled={oauthLoading}
            onClick={handleGoogleSignUp}
            title="Sign up with Google"
            aria-label="Sign up with Google"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-900 shadow transition-transform hover:scale-105 disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.96 3v2.49h3.17c1.86-1.71 2.93-4.23 2.93-7.21 0-.4-.04-.8-.23-1.2z"
              />
              <path
                fill="currentColor"
                d="M12.17 22c2.65 0 4.88-.88 6.5-2.38l-3.17-2.49c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.39v2.57C5.01 19.81 8.33 22 12.17 22z"
              />
              <path
                fill="currentColor"
                d="M6.66 14.02a5.88 5.88 0 0 1 0-3.78V7.67H3.39a9.82 9.82 0 0 0 0 8.92l3.27-2.57z"
              />
              <path
                fill="currentColor"
                d="M12.17 6.18c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.24 14.82 2.25 12.17 2.25 8.33 2.25 5.01 4.44 3.39 7.67l3.27 2.57c.78-2.32 2.95-4.06 5.51-4.06z"
              />
            </svg>
          </button>
          <div className="h-px flex-1 bg-white/15 sm:h-24 sm:w-px sm:flex-none" />
        </div>
      </div>
    </AuthSplitShell>
  );
}
