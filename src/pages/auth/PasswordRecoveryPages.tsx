import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured.');
      return;
    }
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setSent(true);
  };

  return (
    <AuthSplitShell
      heroTitle="Recover Access"
      heroDescription="Enter your registered account email and we will send a secure password recovery link right away."
    >
      <div className="max-w-md py-4">
        <h2 className="text-2xl font-bold text-white">Reset password</h2>
        {sent ? (
          <div className="mt-6 rounded-lg border border-[#a3d929]/30 bg-[#a3d929]/10 p-4 text-xs text-neutral-100">
            If an account exists for <strong>{email}</strong>, a password reset link has been sent.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-6">
            {error ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                {error}
              </div>
            ) : null}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your Email"
              className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#a3d929] py-3 text-sm font-semibold text-neutral-950 hover:bg-[#b5e644] disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Send Recovery Link
            </button>
          </form>
        )}
        <p className="mt-6 text-xs text-neutral-400">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#a3d929] hover:underline">
            Back to Sign in
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setDone(true);
  };

  return (
    <AuthSplitShell
      heroTitle="New Password"
      heroDescription="Choose a strong password of at least 8 characters to keep your Mac-Invoice workspace protected."
    >
      <div className="max-w-md py-4">
        <h2 className="text-2xl font-bold text-white">Set new password</h2>
        {done ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-[#a3d929]/30 bg-[#a3d929]/10 p-4 text-xs text-neutral-100">
              Your password has been updated securely.
            </div>
            <Link
              to="/login"
              className="block rounded-md bg-[#a3d929] py-3 text-center text-sm font-semibold text-neutral-950 hover:bg-[#b5e644]"
            >
              Continue to Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-6">
            {error ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                {error}
              </div>
            ) : null}
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New Password"
              className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
            />
            <input
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat New Password"
              className="w-full border-b border-white/25 bg-transparent pb-2.5 text-sm text-white placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#a3d929] py-3 text-sm font-semibold text-neutral-950 hover:bg-[#b5e644] disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Update Password
            </button>
          </form>
        )}
      </div>
    </AuthSplitShell>
  );
}
