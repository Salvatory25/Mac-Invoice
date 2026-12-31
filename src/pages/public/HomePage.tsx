import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Sparkles,
  Wallet,
  Layers,
  PlayCircle,
  FileText,
  CreditCard,
  Receipt,
  Briefcase,
  Building2,
  Store,
  ArrowUpRight,
} from 'lucide-react';

const BENEFIT_CARDS = [
  {
    icon: ShieldCheck,
    title: 'Fast & Secure Invoicing',
    desc: 'Create, issue, and download vector PDF invoices, quotations, and proformas with immutable audit trails.',
    highlighted: false,
  },
  {
    icon: Sparkles,
    title: '24/7 Mac-Invoice AI',
    desc: 'Ask financial questions in English or Kiswahili — grounded strictly in your authorized business database records.',
    highlighted: true,
  },
  {
    icon: Wallet,
    title: 'Easy Financial Control',
    desc: 'Track full and partial payments via M-Pesa, Bank Transfer, and Cash alongside operating expenses and credit notes.',
    highlighted: false,
  },
  {
    icon: Layers,
    title: 'Multi-Tenant RBAC',
    desc: 'PostgreSQL Row Level Security isolates every company with 5 granular roles from Owner to Viewer.',
    highlighted: false,
  },
];

const SEGMENTS = [
  {
    icon: Briefcase,
    title: 'Freelancers & Consultants',
    role: 'Solo Professionals',
    quote:
      'Send branded quotations with one-click client approval links, convert accepted proposals into invoices, and issue official receipts automatically.',
  },
  {
    icon: Building2,
    title: 'Agencies & SMEs',
    role: 'Growing Teams',
    quote:
      'Assign Sales, Accountant, and Admin permissions while separating invoiced revenue from actual cash collected and operating expenses.',
  },
  {
    icon: Store,
    title: 'Contractors & Retailers',
    role: 'Multi-Currency Operations',
    quote:
      'Handle TZS, KES, UGX, RWF, and USD transactions cleanly with delivery notes, credit notes, and instant customer account statements.',
  },
];

const RESOURCES = [
  {
    tag: 'Invoicing Workflow',
    title: 'Complete Document Lifecycle: From Quotation to Official Receipt',
    to: '/features',
    image: '/images/resources/guide-invoicing.jpg',
    alt: 'East African business professional reviewing digital invoices on a smartphone in a modern office',
  },
  {
    tag: 'Pricing & Plans',
    title: 'Transparent TZS & Multi-Currency SaaS Plans Built to Scale',
    to: '/pricing',
    image: '/images/resources/guide-pricing.jpg',
    alt: 'Minimalist overhead desk setup with laptop, smartphone, and notebook for financial management',
  },
  {
    tag: 'Financial Clarity',
    title: 'Why Separating Invoiced Revenue from Cash Collected Matters',
    to: '/faq',
    image: '/images/resources/guide-cashflow.jpg',
    alt: 'Modern glass financial district office architecture reflecting daylight',
  },
];

const CHART_BARS = [
  { label: 'Jan', h: 42, active: false },
  { label: 'Feb', h: 58, active: false },
  { label: 'Mar', h: 74, active: false },
  { label: 'Apr', h: 52, active: false },
  { label: 'May', h: 88, active: true },
  { label: 'Jun', h: 66, active: false },
];

export function HomePage() {
  const [activeSegment, setActiveSegment] = useState(1);

  return (
    <div className="bg-white text-neutral-900">
      {/* =====================================================================
          HERO SECTION — Dark Grid + Atmospheric Lime Glow + Centered Display
         ===================================================================== */}
      <section
        className="relative overflow-hidden bg-[#070a06] text-white"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 55% at 15% 10%, rgba(163, 217, 41, 0.28), transparent 65%), linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 42px 42px, 42px 42px',
        }}
      >
        <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-24 text-center sm:px-6 sm:py-32 lg:py-36">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-neutral-300 backdrop-blur-sm">
            Welcome to a Modern Financial Experience
          </div>

          <h1 className="mt-7 text-4xl font-extrabold uppercase tracking-tight sm:text-6xl lg:text-[64px] lg:leading-[1.08]">
            <span className="text-[#a3d929]">SAVE</span> YOUR TIME &amp;
            <br />
            LESS <span className="text-[#a3d929]">EXPENSE</span>
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base">
            Professional invoicing, quotations, Mobile Money &amp; bank payment tracking, receipts,
            and financial clarity for Tanzanian, East African, and global businesses.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-full bg-[#a3d929] px-7 py-3 text-sm font-semibold text-neutral-950 shadow-lg shadow-[#a3d929]/20 transition-all hover:bg-[#b5e644]"
            >
              Start 14-Day Free Trial
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10"
            >
              <PlayCircle className="h-4 w-4 text-[#a3d929]" />
              See How it works
            </a>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BENEFITS 4-CARD GRID — "Experience the Future of Invoicing – Mac-Invoice"
         ===================================================================== */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1 text-xs font-medium text-neutral-600">
            <span className="text-[#8fc41b]">✦</span> Built by MacTech Digital
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
            Experience the Future of
            <br />
            Invoicing – <span className="text-[#8cc61a]">Mac-Invoice</span>
          </h2>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFIT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className={
                  card.highlighted
                    ? 'rounded-2xl bg-gradient-to-br from-[#a3d929] via-[#b7e44c] to-[#d2f18a] p-6 text-neutral-950 shadow-md'
                    : 'rounded-2xl border border-neutral-100 bg-[#f8f9fa] p-6 text-neutral-900 transition-colors hover:border-neutral-200'
                }
              >
                <div
                  className={
                    card.highlighted
                      ? 'mb-6 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-950 text-[#a3d929]'
                      : 'mb-6 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white'
                  }
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold">{card.title}</h3>
                <p
                  className={
                    card.highlighted
                      ? 'mt-2.5 text-xs leading-relaxed text-neutral-900/80'
                      : 'mt-2.5 text-xs leading-relaxed text-neutral-500'
                  }
                >
                  {card.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          SHOWCASE 1 — Circular Lime Ring + Analytics Phone Mockup | Right Copy
         ===================================================================== */}
      <section id="how-it-works" className="bg-[#f8f9fa] py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          {/* Left Visual */}
          <div className="flex justify-center">
            <div className="relative flex h-80 w-80 items-center justify-center rounded-full bg-gradient-to-br from-[#a3d929] to-[#87be17] p-6 shadow-inner sm:h-96 sm:w-96">
              <div className="w-56 overflow-hidden rounded-[26px] border-[5px] border-neutral-900 bg-white p-4 shadow-2xl sm:w-64">
                <div className="mb-3 flex items-center justify-between text-[10px] font-semibold text-neutral-400">
                  <span>Mac-Invoice Analytics</span>
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-neutral-700">TZS</span>
                </div>
                <div className="mb-4 flex items-center justify-between border-b border-neutral-100 pb-2 text-[11px]">
                  <span className="font-semibold text-neutral-900">Collections</span>
                  <span className="text-neutral-400">Monthly</span>
                </div>
                <p className="text-[10px] text-neutral-400">Net Cash Collected</p>
                <p className="text-lg font-bold tabular-nums text-neutral-900">TZS 18,450,000</p>
                <div className="mt-4 flex h-28 items-end justify-between gap-2 px-1">
                  {CHART_BARS.map((bar) => (
                    <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
                      <div
                        className={`w-full rounded-full ${
                          bar.active ? 'bg-[#a3d929]' : 'bg-neutral-900'
                        }`}
                        style={{ height: `${bar.h}%` }}
                      />
                      <span className="text-[9px] text-neutral-400">{bar.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Copy */}
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-medium text-neutral-600">
              <span className="text-[#8fc41b]">✦</span> Anywhere, Anytime with Mac-Invoice
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              All <span className="text-[#8cc61a]">Transactions</span> Easily on Your Device
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600">
              Manage every step from Customer to Quotation, Invoice, Partial Payment, Official
              Receipt, and Operating Expense in one responsive workspace—built for desktop, tablet,
              and mobile.
            </p>
            <div className="pt-2">
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-full bg-neutral-950 px-6 py-3 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
              >
                Get Started Free
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SHOWCASE 2 — Left Copy + Capabilities | Right Circular Lime Ring Phone
         ===================================================================== */}
      <section className="bg-white py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          {/* Left Copy */}
          <div className="order-2 space-y-5 lg:order-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1 text-xs font-medium text-neutral-600">
              <span className="text-[#8fc41b]">✦</span> Empowering with Mac-Invoice
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              Empowering Your
              <br />
              <span className="text-[#8cc61a]">Financial</span> Journey
            </h2>
            <p className="text-sm leading-relaxed text-neutral-600">
              Transform how your business bills clients and reconciles revenue. Exact decimal
              calculations, multi-currency clarity, and automated overdue tracking keep your books
              reliable from day one.
            </p>

            <div className="grid grid-cols-2 gap-6 pt-3">
              <div>
                <p className="text-3xl font-extrabold text-[#8cc61a]">6 Docs</p>
                <p className="mt-1 text-xs font-medium text-neutral-500">
                  Invoices, Quotes, Proformas, Receipts, Credit &amp; Delivery Notes
                </p>
              </div>
              <div>
                <p className="text-3xl font-extrabold text-[#8cc61a]">8+ Currencies</p>
                <p className="mt-1 text-xs font-medium text-neutral-500">
                  TZS, KES, UGX, RWF, USD, EUR, GBP &amp; ZAR
                </p>
              </div>
            </div>
          </div>

          {/* Right Visual */}
          <div className="order-1 flex justify-center lg:order-2">
            <div className="relative flex h-80 w-80 items-center justify-center rounded-full bg-gradient-to-br from-[#a3d929] to-[#87be17] p-6 shadow-inner sm:h-96 sm:w-96">
              <div className="w-56 overflow-hidden rounded-[26px] border-[5px] border-neutral-900 bg-white p-4 shadow-2xl sm:w-64">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-neutral-900">Welcome back</span>
                  <span className="h-6 w-6 rounded-full bg-neutral-900 text-center text-[10px] font-bold leading-6 text-[#a3d929]">
                    MI
                  </span>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-[#a3d929] to-[#cbe972] p-3.5 text-neutral-950">
                  <div className="flex items-center justify-between text-[10px] font-semibold">
                    <span>Mac-Invoice Ledger</span>
                    <span>ACTIVE</span>
                  </div>
                  <p className="mt-3 font-mono text-xs font-semibold tracking-wider">INV-01042</p>
                  <p className="mt-2 text-[10px] opacity-75">Total Collected</p>
                  <p className="text-base font-extrabold tabular-nums">TZS 12,480,000</p>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[10px] font-medium text-neutral-600">
                  <div className="rounded-lg bg-neutral-50 p-2">
                    <FileText className="mx-auto mb-1 h-3.5 w-3.5 text-neutral-900" />
                    Invoice
                  </div>
                  <div className="rounded-lg bg-neutral-50 p-2">
                    <CreditCard className="mx-auto mb-1 h-3.5 w-3.5 text-neutral-900" />
                    Pay
                  </div>
                  <div className="rounded-lg bg-neutral-50 p-2">
                    <Receipt className="mx-auto mb-1 h-3.5 w-3.5 text-neutral-900" />
                    Receipt
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BUILT FOR EVERY BUSINESS — 3-Card Clean Layout with Interactive Dots
         ===================================================================== */}
      <section className="bg-[#f8f9fa] py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-medium text-neutral-600">
              <span className="text-[#8fc41b]">✦</span> Who Uses Mac-Invoice
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              Built for <span className="text-[#8cc61a]">Growing Businesses</span>
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {SEGMENTS.map((seg, idx) => {
              const Icon = seg.icon;
              const isSelected = idx === activeSegment;
              return (
                <button
                  key={seg.title}
                  type="button"
                  onClick={() => setActiveSegment(idx)}
                  className={`rounded-2xl border bg-white p-6 text-left transition-all ${
                    isSelected
                      ? 'border-[#a3d929] shadow-lg shadow-[#a3d929]/10'
                      : 'border-neutral-100 hover:border-neutral-200'
                  }`}
                >
                  <div className="mb-4 flex justify-center">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-full ${
                        isSelected
                          ? 'bg-[#a3d929] text-neutral-950'
                          : 'bg-neutral-100 text-neutral-700'
                      }`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                  </div>
                  <h3 className="text-center text-base font-bold text-neutral-900">{seg.title}</h3>
                  <p className="mt-0.5 text-center text-[11px] font-medium text-[#7fb316]">
                    {seg.role}
                  </p>
                  <p className="mt-3 text-center text-xs leading-relaxed text-neutral-500">
                    {seg.quote}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-center gap-2">
            {SEGMENTS.map((seg, idx) => (
              <button
                key={seg.title}
                type="button"
                aria-label={`Highlight ${seg.title}`}
                onClick={() => setActiveSegment(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === activeSegment ? 'w-6 bg-[#8cc61a]' : 'w-2 bg-neutral-300'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          GUIDES & RESOURCES — 2x2 Editorial Card Grid
         ===================================================================== */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1 text-xs font-medium text-neutral-600">
              <span className="text-[#8fc41b]">✦</span> Platform Guides
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
              Take a look at our
              <br />
              <span className="text-[#8cc61a]">guides &amp; resources</span>
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {RESOURCES.map((res) => (
              <Link
                key={res.title}
                to={res.to}
                className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white transition-all hover:border-[#a3d929] hover:shadow-lg"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-neutral-100">
                  <img
                    src={res.image}
                    alt={res.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-950/75 text-white backdrop-blur-sm transition-colors group-hover:bg-[#a3d929] group-hover:text-neutral-950">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <div className="p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7fb316]">
                    {res.tag}
                  </p>
                  <h3 className="mt-1.5 text-base font-bold leading-snug text-neutral-900 group-hover:text-neutral-700">
                    {res.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
