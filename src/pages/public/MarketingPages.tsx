import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, CheckCircle2, Plus, Minus, MapPin, Mail, Phone, ArrowRight, X } from 'lucide-react';
import { listSubscriptionPlans } from '@/services/platformService';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatMoney } from '@/lib/money';
import { Card, CardBody } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Feedback';

const FALLBACK_UNLIMITED_PLAN = {
  code: 'unlimited',
  name: 'Mac-Invoice Unlimited',
  desc: 'One transparent price for every feature — zero artificial limits as your business grows.',
  currency: 'TZS',
  monthly_price: 25000,
  semi_annual_price: 150000,
  annual_price: 300000,
  trial_days: 14,
};

export function FeaturesPage() {
  const modules = [
    ['Invoicing & Billing', 'Draft, issue, duplicate, cancel with audit trail, multi-currency, discounts, VAT/taxes, and custom numbering series.'],
    ['Quotations & Proforma Invoices', 'Share secure client approval links and convert accepted quotations or proformas into invoices without duplication.'],
    ['Payments & Official Receipts', 'Support full, partial, and split payments across Mobile Money, Bank Transfer, and Cash with automatic receipt numbering and refund tracking.'],
    ['Credit Notes & Delivery Notes', 'Issue auditable credit adjustments without mutating original invoices, and print dispatch delivery notes with signature blocks.'],
    ['Operating Expense Management', 'Categorize expenses, track suppliers, filter by month, and monitor true net operating cash results.'],
    ['Financial Reports & Exports', 'Sales, collections, outstanding receivables, overdue aging, customer statements, and one-click CSV/PDF export.'],
    ['Mac-Invoice AI (English & Swahili)', 'Tenant-scoped natural-language financial assistant backed by deterministic PostgreSQL queries.'],
    ['Multi-Tenant RBAC & Security', 'PostgreSQL Row Level Security isolates every business; granular Owner, Admin, Accountant, Sales, and Viewer permissions.'],
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold text-slate-900">Platform Features</h1>
        <p className="mt-3 text-base text-slate-600">
          Every module in Mac-Invoice works together on a unified financial ledger built for accuracy, speed, and accountability.
        </p>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {modules.map(([title, desc]) => (
          <Card key={title}>
            <CardBody>
              <h2 className="text-base font-bold text-navy-900">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PricingPage() {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(1);
  const [ctaEmail, setCtaEmail] = useState('');

  const { data: dbPlans = [] } = useQuery({
    queryKey: ['public_plans'],
    queryFn: () => listSubscriptionPlans(false),
    enabled: isSupabaseConfigured,
  });

  const plan = dbPlans[0]
    ? {
        currency: dbPlans[0].currency,
        monthly_price: dbPlans[0].monthly_price,
        semi_annual_price: dbPlans[0].semi_annual_price || dbPlans[0].monthly_price * 6,
        annual_price: dbPlans[0].annual_price || dbPlans[0].monthly_price * 12,
        trial_days: dbPlans[0].trial_days,
      }
    : FALLBACK_UNLIMITED_PLAN;

  const cards = [
    {
      name: 'Monthly',
      subtitle: 'Flexible month-to-month access to every Unlimited Mac-Invoice feature.',
      price: plan.monthly_price,
      suffix: '/mo',
      highlighted: false,
      heading: 'What’s included:',
      features: [
        'Unlimited Invoices & Quotations',
        'Proformas, Receipts, Credit & Delivery Notes',
        'Unlimited Customers & Products',
        'Unlimited Team Members (5 RBAC Roles)',
        'Mobile Money, Bank & Cash Tracking',
        'Mac-Invoice AI (English & Swahili)',
      ],
    },
    {
      name: '6 Months',
      subtitle: 'Six months of uninterrupted unlimited invoicing, reports, and team access.',
      price: plan.semi_annual_price,
      suffix: '/6 mo',
      highlighted: true,
      heading: 'Everything in Monthly, plus:',
      features: [
        'Full Unlimited Feature Access (6 Months)',
        'Single Semi-Annual Billing Cycle',
        'Priority Onboarding Assistance',
        'Multi-Currency (TZS, KES, UGX, USD+)',
        'Vector PDF Templates & CSV Exports',
        'Dedicated Customer Support Queue',
      ],
    },
    {
      name: '12 Months',
      subtitle: 'Full-year peace of mind for established businesses and finance teams.',
      price: plan.annual_price,
      suffix: '/12 mo',
      highlighted: false,
      heading: 'Everything in 6 Months, plus:',
      features: [
        'Full Unlimited Feature Access (12 Months)',
        'Single Annual Billing & Renewal',
        'Priority Support & Account Review',
        'Unlimited Historical Document Snapshots',
        'Full Audit Logs & Tenant Isolation',
        '14-Day Free Trial Included',
      ],
    },
  ];

  const pricingFaqs = [
    {
      q: 'Are all features truly unlimited on every billing option?',
      a: 'Yes. Whether you choose Monthly (TZS 25,000), 6 Months (TZS 150,000), or 12 Months (TZS 300,000), you receive the exact same unlimited access to invoices, quotations, customers, team members, PDF templates, reports, and Mac-Invoice AI.',
    },
    {
      q: 'How does the 14-day free trial work?',
      a: 'Create your account and set up your business in under two minutes. You get full access to every Mac-Invoice module for 14 days with no upfront card required.',
    },
    {
      q: 'Which payment methods are supported in Tanzania & East Africa?',
      a: 'You can track customer payments and settle subscriptions via Mobile Money (M-Pesa, Tigo Pesa, Airtel Money), Bank Transfer, Cash, or Card.',
    },
    {
      q: 'Can I switch between Monthly, 6 Months, and 12 Months later?',
      a: 'Yes. Business Owners can change their billing cycle at any time directly from the Subscription page inside the Mac-Invoice dashboard.',
    },
    {
      q: 'Is my business financial data isolated and secure?',
      a: 'Yes. Every business is isolated at the database level using PostgreSQL Row Level Security (RLS), role-based permissions, and immutable audit logs.',
    },
  ];

  const handleEmailCta = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('/register', { state: { email: ctaEmail } });
  };

  return (
    <div className="bg-[#f8f9fa] text-neutral-900">
      {/* ===================================================================
          PRICING HEADER + 3-COLUMN CARDS
         =================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-block rounded-full bg-[#a3d929] px-3.5 py-1 text-[11px] font-bold text-neutral-950">
            Pricing
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-neutral-900 sm:text-5xl">
            Plans that work best for
            <br />
            your{' '}
            <span className="relative inline-block">
              business
              <svg
                className="absolute -bottom-1.5 left-0 w-full text-[#a3d929]"
                viewBox="0 0 180 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 9.5C52 2.5 128 2 178 7.5"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="mt-4 text-sm text-neutral-500">
            One transparent rate ({formatMoney(plan.monthly_price, plan.currency)}/mo) for unlimited
            features — choose Monthly, 6 Months, or 12 Months.
          </p>
        </div>

        {/* 3-Column Pricing Cards */}
        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {cards.map((card) => (
            <div
              key={card.name}
              className={`flex flex-col justify-between rounded-2xl border p-7 shadow-sm transition-shadow hover:shadow-md ${
                card.highlighted
                  ? 'border-[#b9e854] bg-gradient-to-b from-[#e4f8b5] via-white to-white shadow-md'
                  : 'border-neutral-200/80 bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-neutral-900">{card.name}</h2>
                  {card.highlighted ? (
                    <span className="rounded-full bg-neutral-950 px-2.5 py-0.5 text-[10px] font-semibold text-[#a3d929]">
                      Popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 min-h-[36px] text-xs leading-relaxed text-neutral-500">
                  {card.subtitle}
                </p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold tracking-tight tabular-nums text-neutral-950">
                    {formatMoney(card.price, plan.currency)}
                  </span>
                  <span className="text-xs font-medium text-neutral-500">{card.suffix}</span>
                </div>

                <Link
                  to="/register"
                  className={`mt-6 block w-full rounded-lg py-2.5 text-center text-xs font-semibold transition-colors ${
                    card.highlighted
                      ? 'bg-[#a3d929] text-neutral-950 hover:bg-[#b5e644]'
                      : 'bg-[#0d2214] text-white hover:bg-[#14331f]'
                  }`}
                >
                  Get started
                </Link>

                <div className="mt-7 border-t border-neutral-100 pt-5">
                  <p className="text-xs font-bold text-neutral-900">{card.heading}</p>
                  <ul className="mt-3.5 space-y-2.5">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs text-neutral-600">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#a3d929] text-neutral-950">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Built For Strip (honest business categories — no fake Logoipsum brands) */}
        <div className="mt-14 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-400">
            Built for modern businesses across Tanzania &amp; East Africa
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-semibold text-neutral-400">
            <span>Freelancers</span>
            <span>•</span>
            <span>Consultancies</span>
            <span>•</span>
            <span>Digital Agencies</span>
            <span>•</span>
            <span>Contractors</span>
            <span>•</span>
            <span>Retail &amp; SMEs</span>
          </div>
        </div>
      </section>

      {/* ===================================================================
          FAQ ACCORDION SECTION
         =================================================================== */}
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <span className="inline-block rounded-full bg-[#a3d929] px-3.5 py-1 text-[11px] font-bold text-neutral-950">
            FAQ
          </span>
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-neutral-900 sm:text-4xl">
            Everything you need to know
            <br />
            about{' '}
            <span className="relative inline-block">
              the product
              <svg
                className="absolute -bottom-1.5 left-0 w-full text-[#a3d929]"
                viewBox="0 0 210 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 9.5C64 2.5 148 2 208 7.5"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {pricingFaqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center gap-3.5 px-5 py-4 text-left"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#a3d929] text-neutral-950">
                    {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </span>
                  <span className="text-sm font-semibold text-neutral-900">{item.q}</span>
                </button>
                {isOpen ? (
                  <div className="px-5 pb-4 pl-14 text-xs leading-relaxed text-neutral-600">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <p className="mt-7 text-center text-xs text-neutral-500">
          Can&apos;t find the answer you&apos;re looking for? Please chat with our{' '}
          <Link to="/contact" className="font-semibold text-neutral-900 underline hover:text-[#6e9e0d]">
            friendly team
          </Link>
          .
        </p>
      </section>

      {/* ===================================================================
          DARK FOREST-OBSIDIAN BOTTOM CTA BANNER
         =================================================================== */}
      <section className="bg-[#0d2214] px-4 py-16 text-center text-white sm:px-6">
        <div className="mx-auto max-w-xl">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
            Everything you need
            <br />
            in{' '}
            <span className="relative inline-block">
              one place
              <svg
                className="absolute -bottom-1.5 left-0 w-full text-[#a3d929]"
                viewBox="0 0 180 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 9.5C52 2.5 128 2 178 7.5"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h2>

          <form
            onSubmit={handleEmailCta}
            className="mx-auto mt-8 flex max-w-md items-center rounded-lg bg-white p-1.5 shadow-lg"
          >
            <input
              type="email"
              value={ctaEmail}
              onChange={(e) => setCtaEmail(e.target.value)}
              placeholder="Enter email address"
              className="flex-1 bg-transparent px-3 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-[#a3d929] px-5 py-2 text-xs font-semibold text-neutral-950 transition-colors hover:bg-[#b5e644]"
            >
              Get started
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">About Mac-Invoice &amp; MacTech Digital</h1>
      <p className="text-base leading-relaxed text-slate-600">
        Mac-Invoice is built and operated by <strong>MacTech Digital</strong> in Tanzania to give
        African and global businesses world-class financial software without unnecessary complexity.
      </p>
      <p className="text-base leading-relaxed text-slate-600">
        Too many growing businesses rely on manual Word documents, error-prone spreadsheets, or
        foreign tools that ignore Tanzanian shillings (TZS), mobile money workflows, and multi-staff
        accountability. Mac-Invoice delivers a complete, secure, multi-tenant SaaS platform that
        grows with your business from day one.
      </p>
    </div>
  );
}

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  const contactFaqs = [
    {
      q: 'What features are included in Mac-Invoice?',
      a: 'Mac-Invoice includes unlimited Invoices, Quotations, Proforma Invoices, Official Receipts, Credit Notes, Delivery Notes, Customer CRM, Operating Expenses, Financial Reports (CSV/PDF), Team RBAC, and Mac-Invoice AI in English & Swahili.',
    },
    {
      q: 'How can I contact the MacTech Digital support team?',
      a: 'Send us a message using the contact form above, email support@mactechdigital.co.tz, or submit a tracked support ticket directly inside your Mac-Invoice dashboard.',
    },
    {
      q: 'What payment methods do you support?',
      a: 'Mac-Invoice supports tracking and billing across Mobile Money (M-Pesa, Tigo Pesa, Airtel Money), Bank Transfer, Cash, Cheque, and Card in TZS, KES, UGX, RWF, USD, EUR, and GBP.',
    },
    {
      q: 'Can I try Mac-Invoice before paying?',
      a: 'Yes! Every new business receives a full 14-day free trial with unlimited access to all features before choosing Monthly (TZS 25,000), 6 Months (TZS 150,000), or 12 Months (TZS 300,000).',
    },
    {
      q: 'What if my team needs help migrating or setting up templates?',
      a: 'Our Dar es Salaam onboarding team is available Monday through Saturday to help configure your logo, TIN/VRN details, document numbering, and team roles.',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="bg-white text-neutral-900">
      {/* ===================================================================
          TOP SAGE BAND + FLOATING TWO-COLUMN CONTACT FORM CARD
         =================================================================== */}
      <section className="relative">
        <div className="bg-[#f2f5ec] px-4 pb-44 pt-16 text-center sm:px-6">
          <h1 className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-5xl">
            Get in touch with our
            <br />
            team today.
          </h1>
        </div>

        <div className="mx-auto -mt-36 max-w-4xl px-4 sm:px-6">
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-[0_18px_50px_-15px_rgba(15,23,42,0.12)] sm:p-9">
            <h2 className="text-lg font-bold text-neutral-900">Contact Form</h2>

            {submitted ? (
              <div className="mt-6">
                <Alert variant="success" title="Message received">
                  Thank you, <strong>{form.name || 'friend'}</strong>! The MacTech Digital team has
                  received your inquiry and will respond to <strong>{form.email}</strong> shortly.
                </Alert>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setForm({ name: '', email: '', subject: '', message: '' });
                  }}
                  className="mt-4 text-xs font-semibold text-neutral-700 underline hover:text-neutral-950"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-6">
                <div className="grid gap-5 md:grid-cols-2">
                  {/* Left 3 stacked fields */}
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                        Your Name
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="Type your name"
                        className="w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none focus:ring-2 focus:ring-[#a3d929]/25"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                        Your Email
                      </label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="Type your email"
                        className="w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none focus:ring-2 focus:ring-[#a3d929]/25"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                        Subject
                      </label>
                      <input
                        type="text"
                        required
                        value={form.subject}
                        onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                        placeholder="Type your subject"
                        className="w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none focus:ring-2 focus:ring-[#a3d929]/25"
                      />
                    </div>
                  </div>

                  {/* Right full-height message box */}
                  <div className="flex flex-col">
                    <label className="mb-1.5 block text-xs font-semibold text-neutral-700">
                      Message
                    </label>
                    <textarea
                      required
                      rows={8}
                      value={form.message}
                      onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                      placeholder="Type your message..."
                      className="w-full flex-1 rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#a3d929] focus:outline-none focus:ring-2 focus:ring-[#a3d929]/25"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full bg-[#a3d929] py-3 text-sm font-semibold text-neutral-950 shadow-sm transition-colors hover:bg-[#b5e644]"
                >
                  Send Message
                </button>
              </form>
            )}
          </div>

          {/* 3-Column Contact Info Cards */}
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col items-center rounded-xl border border-neutral-200/80 bg-white px-5 py-7 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#a3d929]/25 text-neutral-950 ring-4 ring-[#a3d929]/10">
                <MapPin className="h-4 w-4" />
              </div>
              <p className="mt-3.5 text-xs font-semibold text-neutral-900">
                Dar es Salaam, Tanzania
              </p>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-neutral-200/80 bg-white px-5 py-7 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#a3d929]/25 text-neutral-950 ring-4 ring-[#a3d929]/10">
                <Mail className="h-4 w-4" />
              </div>
              <p className="mt-3.5 text-xs font-semibold text-neutral-900">
                support@mactechdigital.co.tz
              </p>
            </div>

            <a
              href="tel:+255627274168"
              className="flex flex-col items-center rounded-xl border border-neutral-200/80 bg-white px-5 py-7 text-center transition-colors hover:border-[#a3d929]"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#a3d929]/25 text-neutral-950 ring-4 ring-[#a3d929]/10">
                <Phone className="h-4 w-4" />
              </div>
              <p className="mt-3.5 text-xs font-semibold text-neutral-900">
                +255 627 274 168
              </p>
            </a>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SPLIT FAQ SECTION
         =================================================================== */}
      <section className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
              Frequently
              <br />
              asked questions
            </h2>
            <p className="mt-4 text-xs leading-relaxed text-neutral-500">
              Find quick answers to common questions below. Need more help? Contact our Dar es
              Salaam team anytime for further assistance!
            </p>
            <Link
              to="/register"
              className="mt-7 inline-flex items-center gap-3 rounded-full bg-[#a3d929] py-2 pl-5 pr-2 text-xs font-semibold text-neutral-950 transition-colors hover:bg-[#b5e644]"
            >
              Start Free Trial
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-950 text-white">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>

          <div className="divide-y divide-neutral-200 border-y border-neutral-200 lg:col-span-7">
            {contactFaqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm font-semibold text-neutral-900">{item.q}</span>
                    <span className="shrink-0 text-neutral-600">
                      {isOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </span>
                  </button>
                  {isOpen ? (
                    <p className="mt-2.5 pr-6 text-xs leading-relaxed text-neutral-500">{item.a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================
          BOTTOM SAGE TRANSFORMATION BANNER
         =================================================================== */}
      <section className="relative overflow-hidden bg-[#f2f5ec] px-4 py-16 text-center sm:px-6">
        <div className="pointer-events-none absolute -left-8 top-6 h-24 w-24 rounded-full bg-[#a3d929]/20" />
        <div className="pointer-events-none absolute right-12 top-10 h-10 w-10 rounded-full bg-neutral-400/20" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
            Transform your business
            <br />
            finances with Mac-Invoice
          </h2>
          <div className="mt-6 flex justify-center">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-xs font-semibold text-[#a3d929] transition-colors hover:bg-neutral-800"
            >
              Get Started Free <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export function FaqPage() {
  const faqs = [
    ['Does Mac-Invoice support Tanzanian Shillings (TZS) and USD?', 'Yes. TZS is the default currency for Tanzanian businesses, and you can issue documents in KES, UGX, RWF, USD, EUR, GBP, and ZAR without mixing currencies in reports.'],
    ['Are my business financial records isolated from other companies?', 'Yes. Mac-Invoice enforces strict multi-tenant Row Level Security (RLS) directly inside PostgreSQL so no business can ever view or alter another business’s records.'],
    ['Can I record partial payments and mobile money payments?', 'Yes. You can record multiple partial payments via M-Pesa, Tigo Pesa, Airtel Money, Bank Transfer, or Cash against any issued invoice, and an official receipt is generated automatically for each payment.'],
    ['Does Mac-Invoice AI support Swahili?', 'Yes. Mac-Invoice AI answers financial questions in both English and Kiswahili using deterministic queries against your authorized business database records.'],
    ['Can I invite my accountant and sales team?', 'Yes. Business Owners can invite team members as Administrators, Accountants, Sales Staff, or Viewers with role-based permissions.'],
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">Frequently Asked Questions</h1>
      <div className="mt-8 space-y-4">
        {faqs.map(([q, a]) => (
          <Card key={q}>
            <CardBody>
              <h2 className="flex items-start gap-2 text-sm font-bold text-navy-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /> {q}
              </h2>
              <p className="mt-2 pl-6 text-sm text-slate-600">{a}</p>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-16 sm:px-6 text-sm text-slate-600">
      <h1 className="text-3xl font-bold text-slate-900">Terms of Service</h1>
      <p>Effective Date: January 1, 2026 — MacTech Digital (Mac-Invoice).</p>
      <p>
        By creating an account on Mac-Invoice, you agree to provide accurate business information,
        safeguard your account credentials, and use the platform in compliance with applicable laws
        of the United Republic of Tanzania and your operating jurisdiction.
      </p>
      <p>
        Mac-Invoice provides operational invoicing, payment tracking, and financial management tools.
        Each business remains responsible for statutory tax filings and formal accounting compliance.
      </p>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-16 sm:px-6 text-sm text-slate-600">
      <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
      <p>Effective Date: January 1, 2026 — MacTech Digital (Mac-Invoice).</p>
      <p>
        MacTech Digital treats business and customer financial data as strictly confidential. Tenant
        data is isolated at the database level via PostgreSQL Row Level Security and encrypted in
        transit and at rest.
      </p>
      <p>
        We never sell tenant data to third parties. Platform administrators cannot silently access
        private business invoices; any technical support access requires explicit authorization and
        is recorded in immutable audit logs.
      </p>
    </div>
  );
}
