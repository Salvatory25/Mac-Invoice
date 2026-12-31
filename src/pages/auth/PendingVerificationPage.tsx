import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, RefreshCw, Phone, LogOut, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/utils';
import type { PaymentTransaction } from '@/types/database';
import { Logo } from '@/components/ui/Logo';

export function PendingVerificationPage() {
  const navigate = useNavigate();
  const { activeBusiness, activeSubscription, isSuperAdmin, refreshContext, signOut } = useAuth();
  const [checking, setChecking] = useState(false);
  const [latestTx, setLatestTx] = useState<PaymentTransaction | null>(null);

  useEffect(() => {
    if (activeSubscription?.status === 'active') {
      navigate('/app/dashboard', { replace: true });
    }
  }, [activeSubscription?.status, navigate]);

  useEffect(() => {
    if (!activeBusiness?.id) return;
    supabase
      .from('payment_transactions')
      .select('*')
      .eq('business_id', activeBusiness.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setLatestTx(data as PaymentTransaction);
      });
  }, [activeBusiness?.id]);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      await refreshContext();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#070a06] px-4 py-12 text-white"
      style={{
        backgroundImage: `
          radial-gradient(ellipse 65% 50% at 15% 10%, rgba(163, 217, 41, 0.25), transparent 60%),
          linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)
        `,
        backgroundSize: '100% 100%, 42px 42px, 42px 42px',
      }}
    >
      <div className="mb-7">
        <Logo variant="lime" showTagline />
      </div>

      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-white p-7 text-center text-neutral-900 shadow-2xl sm:p-9">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#a3d929]/20">
          {activeSubscription?.status === 'active' ? (
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          ) : (
            <Clock className="h-7 w-7 text-[#6e9e0d]" />
          )}
        </div>

        <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800">
          AWAITING SUPER-ADMIN VERIFICATION
        </span>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-neutral-900">
          Payment Submitted Successfully
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-neutral-600 sm:text-sm">
          We received your payment reference for{' '}
          <strong>{activeBusiness?.name ?? 'your business'}</strong>. Please wait while our
          MacTech Digital administrator verifies your payment and activates your Unlimited
          workspace.
        </p>

        {/* Submitted Payment Details Card */}
        <div className="mt-6 space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left text-xs">
          <div className="flex justify-between">
            <span className="text-neutral-500">Business</span>
            <span className="font-semibold text-neutral-900">{activeBusiness?.name ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Plan &amp; Cycle</span>
            <span className="font-semibold capitalize text-neutral-900">
              {activeSubscription?.plan?.name ?? 'Mac-Invoice Unlimited'} •{' '}
              {(activeSubscription?.billing_cycle ?? 'monthly').replace(/_/g, ' ')}
            </span>
          </div>
          {latestTx ? (
            <>
              <div className="flex justify-between">
                <span className="text-neutral-500">Amount Submitted</span>
                <span className="font-bold tabular-nums text-neutral-950">
                  {formatMoney(latestTx.amount, latestTx.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Reference ID</span>
                <span className="font-mono font-bold text-neutral-950">
                  {latestTx.provider_reference || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Submitted On</span>
                <span className="text-neutral-700">{formatDate(latestTx.created_at, 'dd MMM yyyy, HH:mm')}</span>
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheckStatus}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#a3d929] px-5 py-2.5 text-xs font-semibold text-neutral-950 shadow-sm transition-colors hover:bg-[#b5e644] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Check Verification Status'}
          </button>

          <a
            href="tel:+255627274168"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
          >
            <Phone className="h-3.5 w-3.5" /> +255 627 274 168
          </a>
        </div>

        {isSuperAdmin ? (
          <div className="mt-5 border-t border-neutral-100 pt-4">
            <Link
              to="/admin/subscriptions"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2 text-xs font-semibold text-[#a3d929] hover:bg-neutral-800"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Open Super-Admin Console to Verify
            </Link>
          </div>
        ) : null}

        <div className="mt-5">
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/login', { replace: true });
            }}
            className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
