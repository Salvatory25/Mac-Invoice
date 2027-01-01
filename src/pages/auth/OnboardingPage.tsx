import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Globe,
  ReceiptText,
  CreditCard,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { submitOnboardingPayment } from '@/services/platformService';
import { formatMoney, SUPPORTED_CURRENCIES } from '@/lib/money';
import { slugify } from '@/lib/utils';
import type { BillingCycle } from '@/types/database';
import { Logo } from '@/components/ui/Logo';
import { Alert } from '@/components/ui/Feedback';

const STEPS = [
  { id: 1, title: 'Business Profile', subtitle: 'Name & industry', icon: Building2 },
  { id: 2, title: 'Location & Currency', subtitle: 'TZS & timezone', icon: Globe },
  { id: 3, title: 'Tax & Contacts', subtitle: 'Email, phone & TIN', icon: ReceiptText },
  { id: 4, title: 'Billing & Payment', subtitle: 'Pay & verify', icon: CreditCard },
];

const BILLING_PLANS: Array<{
  cycle: BillingCycle;
  label: string;
  amount: number;
  note: string;
}> = [
  { cycle: 'monthly', label: 'Monthly', amount: 25000, note: '1 Month Unlimited' },
  { cycle: 'semi_annual', label: '6 Months', amount: 150000, note: '6 Months Unlimited' },
  { cycle: 'annual', label: '12 Months', amount: 300000, note: '12 Months Unlimited' },
];

const fieldClass =
  'block w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none focus:ring-2 focus:ring-[#a3d929]/25';

const ONBOARDING_STORAGE_KEY = 'mac_invoice_onboarding_draft_v2';

function readOnboardingDraft() {
  try {
    const raw = window.sessionStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { step?: number; form?: Record<string, string> };
  } catch {
    return null;
  }
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user, isSuperAdmin, refreshContext, signOut } = useAuth();
  const saved = readOnboardingDraft();

  const [step, setStep] = useState<number>(() =>
    saved?.step && saved.step >= 1 && saved.step <= 4 ? saved.step : 1
  );
  const [submitting, setSubmitting] = useState(false);
  const [createdBusinessId, setCreatedBusinessId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState(() => ({
    name: saved?.form?.name ?? '',
    business_type: saved?.form?.business_type ?? 'Limited Company',
    industry: saved?.form?.industry ?? 'Professional Services',
    country: saved?.form?.country ?? 'Tanzania',
    city: saved?.form?.city ?? 'Dar es Salaam',
    address_line1: saved?.form?.address_line1 ?? '',
    currency: saved?.form?.currency ?? 'TZS',
    timezone: saved?.form?.timezone ?? 'Africa/Dar_es_Salaam',
    email: saved?.form?.email ?? user?.email ?? '',
    phone: saved?.form?.phone ?? '',
    tin_number: saved?.form?.tin_number ?? '',
    vrn_number: saved?.form?.vrn_number ?? '',
    billing_cycle: (saved?.form?.billing_cycle as BillingCycle) ?? 'monthly',
    payment_method: saved?.form?.payment_method ?? 'mobile_money',
    payment_reference: saved?.form?.payment_reference ?? '',
    payer_phone: saved?.form?.payer_phone ?? '',
    payment_notes: saved?.form?.payment_notes ?? '',
  }));

  useEffect(() => {
    try {
      window.sessionStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({ step, form }));
    } catch {
      // Ignore storage quota errors
    }
  }, [step, form]);

  useEffect(() => {
    if (user?.email && !form.email) {
      setForm((prev) => ({ ...prev, email: user.email ?? '' }));
    }
  }, [user?.email, form.email]);

  const update = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const goNext = () => {
    if (step === 1 && !form.name.trim()) {
      setError('Please enter your business name to continue.');
      return;
    }
    setError(null);
    setStep((s) => Math.min(4, s + 1));
  };

  const selectedPlan =
    BILLING_PLANS.find((p) => p.cycle === form.billing_cycle) ?? BILLING_PLANS[0];

  const handleComplete = async () => {
    setError(null);
    if (!form.name.trim()) {
      setError('Business name is required.');
      setStep(1);
      return;
    }
    if (!form.payment_reference.trim()) {
      setError('Please enter your Mobile Money / Bank transaction reference ID so Super-Admin can verify your payment.');
      return;
    }

    setSubmitting(true);
    try {
      let businessId = createdBusinessId;

      if (!businessId) {
        const { data: createdBusiness, error: rpcError } = await supabase.rpc(
          'create_business_with_owner',
          {
            p_name: form.name.trim(),
            p_slug: slugify(form.name) || 'business',
            p_business_type: form.business_type,
            p_industry: form.industry,
            p_country: form.country,
            p_email: form.email.trim() || null,
            p_phone: form.phone.trim() || null,
            p_address_line1: form.address_line1.trim() || null,
            p_city: form.city.trim() || null,
            p_currency: form.currency,
            p_timezone: form.timezone,
            p_tin_number: form.tin_number.trim() || null,
            p_vrn_number: form.vrn_number.trim() || null,
          }
        );

        if (rpcError) throw rpcError;
        businessId = createdBusiness?.id ?? null;
        if (businessId) {
          setCreatedBusinessId(businessId);
          window.localStorage.setItem('mac_invoice_active_business_id', businessId);
        }
      }

      if (businessId) {
        await submitOnboardingPayment({
          businessId,
          billingCycle: form.billing_cycle as BillingCycle,
          paymentMethod: form.payment_method,
          referenceNumber: form.payment_reference.trim(),
          payerPhone: form.payer_phone.trim() || form.phone.trim() || undefined,
          notes: form.payment_notes.trim() || undefined,
        });
      }

      window.sessionStorage.removeItem(ONBOARDING_STORAGE_KEY);
      await refreshContext();
      navigate('/pending-verification', { replace: true });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Failed to set up business. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#070a06] px-4 py-10 text-white sm:px-6"
      style={{
        backgroundImage: `
          radial-gradient(ellipse 65% 50% at 15% 8%, rgba(163, 217, 41, 0.25), transparent 60%),
          radial-gradient(circle at 88% 90%, rgba(163, 217, 41, 0.14), transparent 50%),
          linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)
        `,
        backgroundSize: '100% 100%, 100% 100%, 42px 42px, 42px 42px',
      }}
    >
      <div className="mx-auto max-w-3xl">
        {/* Top Bar */}
        <div className="mb-8 flex items-center justify-between">
          <Logo variant="lime" showTagline />
          <div className="flex items-center gap-3">
            {user?.email ? (
              <span className="hidden text-xs text-neutral-400 md:inline">
                {user.email}
              </span>
            ) : null}
            {isSuperAdmin ? (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#a3d929] px-3.5 py-1 text-xs font-bold text-neutral-950 hover:bg-[#b5e644]"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Super Admin Console
              </button>
            ) : null}
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#a3d929]">
              Step {step} of 4
            </span>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-neutral-300 hover:bg-white/10 hover:text-white"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        {/* Heading */}
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Set up your <span className="text-[#a3d929]">Mac-Invoice</span> workspace
          </h1>
          <p className="mt-1.5 text-xs text-neutral-400 sm:text-sm">
            Complete your business profile and submit your subscription payment for Super-Admin verification.
          </p>
        </div>

        {/* 4-Step Progress Cards */}
        <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = s.id === step;
            const completed = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => s.id < step && setStep(s.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left transition-all ${
                  active
                    ? 'border-[#a3d929] bg-[#a3d929] text-neutral-950 shadow-lg shadow-[#a3d929]/15'
                    : completed
                      ? 'border-[#a3d929]/40 bg-[#a3d929]/10 text-[#a3d929]'
                      : 'border-white/10 bg-white/5 text-neutral-400'
                }`}
              >
                {completed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Icon className="h-4 w-4 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{s.title}</p>
                  <p
                    className={`hidden truncate text-[10px] sm:block ${
                      active ? 'text-neutral-900/75' : 'opacity-70'
                    }`}
                  >
                    {s.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Main White Form Card */}
        <div className="rounded-2xl border border-white/10 bg-white p-6 text-neutral-900 shadow-2xl sm:p-8">
          {error ? (
            <Alert variant="error" className="mb-5">
              {error}
            </Alert>
          ) : null}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Tell us about your business</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  These details appear on your invoices, quotations, proformas, and official receipts.
                </p>
              </div>

              <div>
                <label htmlFor="biz-name" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                  Business Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="biz-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="e.g. Kilimanjaro Digital Solutions Ltd"
                  className={fieldClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="biz-type" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Business Type
                  </label>
                  <select
                    id="biz-type"
                    value={form.business_type}
                    onChange={(e) => update('business_type', e.target.value)}
                    className={fieldClass}
                  >
                    <option value="Sole Proprietor / Freelancer">Sole Proprietor / Freelancer</option>
                    <option value="Limited Company">Limited Company</option>
                    <option value="Partnership">Partnership</option>
                    <option value="Agency / Consultancy">Agency / Consultancy</option>
                    <option value="NGO / Non-Profit">NGO / Non-Profit</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="biz-industry" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Industry
                  </label>
                  <select
                    id="biz-industry"
                    value={form.industry}
                    onChange={(e) => update('industry', e.target.value)}
                    className={fieldClass}
                  >
                    <option value="Professional Services">Professional Services</option>
                    <option value="Technology & Software">Technology &amp; Software</option>
                    <option value="Construction & Contracting">Construction &amp; Contracting</option>
                    <option value="Tourism & Hospitality">Tourism &amp; Hospitality</option>
                    <option value="Retail & Wholesale">Retail &amp; Wholesale</option>
                    <option value="Logistics & Transport">Logistics &amp; Transport</option>
                    <option value="Healthcare">Healthcare</option>
                    <option value="Education & Training">Education &amp; Training</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Regional &amp; currency preferences</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Pre-configured for Tanzania (TZS, Africa/Dar_es_Salaam) — customizable for any market.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="biz-country" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Country
                  </label>
                  <select
                    id="biz-country"
                    value={form.country}
                    onChange={(e) => update('country', e.target.value)}
                    className={fieldClass}
                  >
                    <option value="Tanzania">Tanzania</option>
                    <option value="Kenya">Kenya</option>
                    <option value="Uganda">Uganda</option>
                    <option value="Rwanda">Rwanda</option>
                    <option value="South Africa">South Africa</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="United States">United States</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="biz-city" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    City / Region
                  </label>
                  <input
                    id="biz-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => update('city', e.target.value)}
                    placeholder="Dar es Salaam"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="biz-address" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                  Physical Address (Optional)
                </label>
                <input
                  id="biz-address"
                  type="text"
                  value={form.address_line1}
                  onChange={(e) => update('address_line1', e.target.value)}
                  placeholder="Plot 42, Ali Hassan Mwinyi Road, Kinondoni"
                  className={fieldClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="biz-currency" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Default Currency
                  </label>
                  <select
                    id="biz-currency"
                    value={form.currency}
                    onChange={(e) => update('currency', e.target.value)}
                    className={fieldClass}
                  >
                    {Object.values(SUPPORTED_CURRENCIES).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="biz-tz" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Time Zone
                  </label>
                  <select
                    id="biz-tz"
                    value={form.timezone}
                    onChange={(e) => update('timezone', e.target.value)}
                    className={fieldClass}
                  >
                    <option value="Africa/Dar_es_Salaam">Africa/Dar_es_Salaam (EAT, UTC+3)</option>
                    <option value="Africa/Nairobi">Africa/Nairobi (EAT, UTC+3)</option>
                    <option value="Africa/Kampala">Africa/Kampala (EAT, UTC+3)</option>
                    <option value="Africa/Kigali">Africa/Kigali (CAT, UTC+2)</option>
                    <option value="Africa/Johannesburg">Africa/Johannesburg (SAST, UTC+2)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Contact &amp; optional tax details</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Tax registration numbers (TIN / VRN) are optional and can be updated anytime in Settings.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="biz-email" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Business Email
                  </label>
                  <input
                    id="biz-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    placeholder="billing@company.co.tz"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="biz-phone" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Business Phone
                  </label>
                  <input
                    id="biz-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => update('phone', e.target.value)}
                    placeholder="+255 627 274 168"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="biz-tin" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    TIN Number (Optional)
                  </label>
                  <input
                    id="biz-tin"
                    type="text"
                    value={form.tin_number}
                    onChange={(e) => update('tin_number', e.target.value)}
                    placeholder="e.g. 123-456-789"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="biz-vrn" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    VRN / VAT Number (Optional)
                  </label>
                  <input
                    id="biz-vrn"
                    type="text"
                    value={form.vrn_number}
                    onChange={(e) => update('vrn_number', e.target.value)}
                    placeholder="e.g. 40-012345-A"
                    className={fieldClass}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">
                  Billing &amp; Payment Verification
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Select your Mac-Invoice Unlimited billing period, complete payment, and enter your
                  transaction reference for Super-Admin verification.
                </p>
              </div>

              {/* 3-option billing cycle selector */}
              <div className="grid gap-3 sm:grid-cols-3">
                {BILLING_PLANS.map((bp) => {
                  const selected = form.billing_cycle === bp.cycle;
                  return (
                    <button
                      key={bp.cycle}
                      type="button"
                      onClick={() => update('billing_cycle', bp.cycle)}
                      className={`rounded-xl border-2 p-4 text-left transition-all ${
                        selected
                          ? 'border-[#a3d929] bg-[#f4fbe4]'
                          : 'border-neutral-200 bg-white hover:border-neutral-300'
                      }`}
                    >
                      <p className="text-xs font-bold text-neutral-900">{bp.label}</p>
                      <p className="mt-1 text-lg font-extrabold tabular-nums text-neutral-950">
                        {formatMoney(bp.amount, 'TZS')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-500">{bp.note}</p>
                    </button>
                  );
                })}
              </div>

              {/* Payment Instructions Box */}
              <div className="rounded-xl border border-neutral-200 bg-[#0b1008] p-4 text-xs text-neutral-200">
                <p className="flex items-center gap-1.5 font-bold text-[#a3d929]">
                  <ShieldCheck className="h-4 w-4" />
                  How to Pay ({formatMoney(selectedPlan.amount, 'TZS')} — {selectedPlan.label})
                </p>
                <ul className="mt-2 space-y-1 text-neutral-300">
                  <li>
                    • <strong>Mobile Money (M-Pesa / Tigo Pesa / Airtel Money / Halopesa):</strong>{' '}
                    Send <strong>{formatMoney(selectedPlan.amount, 'TZS')}</strong> to{' '}
                    <strong className="text-white">+255 627 274 168</strong> (MacTech Digital)
                  </li>
                  <li>
                    • Enter the confirmation <strong>Transaction Reference ID</strong> below and
                    submit. Super-Admin verifies and activates your account promptly.
                  </li>
                </ul>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pay-method" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Payment Method
                  </label>
                  <select
                    id="pay-method"
                    value={form.payment_method}
                    onChange={(e) => update('payment_method', e.target.value)}
                    className={fieldClass}
                  >
                    <option value="mobile_money">Mobile Money (M-Pesa / Tigo Pesa / Airtel / Halopesa)</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash / Office Receipt</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="pay-phone" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                    Payer Phone / Account Name
                  </label>
                  <input
                    id="pay-phone"
                    type="text"
                    value={form.payer_phone}
                    onChange={(e) => update('payer_phone', e.target.value)}
                    placeholder="e.g. +255 7XX XXX XXX"
                    className={fieldClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pay-ref" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                  Transaction Reference / Receipt ID <span className="text-red-600">*</span>
                </label>
                <input
                  id="pay-ref"
                  type="text"
                  required
                  value={form.payment_reference}
                  onChange={(e) => update('payment_reference', e.target.value)}
                  placeholder="e.g. RLK8492ABC / Bank Ref #"
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="pay-notes" className="mb-1.5 block text-xs font-semibold text-neutral-700">
                  Additional Note (Optional)
                </label>
                <input
                  id="pay-notes"
                  type="text"
                  value={form.payment_notes}
                  onChange={(e) => update('payment_notes', e.target.value)}
                  placeholder="Any extra detail for the verification team"
                  className={fieldClass}
                />
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-neutral-100 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => s - 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <button
                key="btn-continue"
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-2 rounded-full bg-[#a3d929] px-6 py-2.5 text-xs font-semibold text-neutral-950 shadow-sm transition-colors hover:bg-[#b5e644]"
              >
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                key="btn-complete"
                type="button"
                disabled={submitting}
                onClick={handleComplete}
                className="inline-flex items-center gap-2 rounded-full bg-[#a3d929] px-6 py-2.5 text-xs font-semibold text-neutral-950 shadow-sm transition-colors hover:bg-[#b5e644] disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Submit Payment &amp; Request Verification
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
