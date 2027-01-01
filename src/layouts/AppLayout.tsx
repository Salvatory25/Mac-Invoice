import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FileCheck2,
  FileClock,
  Receipt,
  FileMinus2,
  Truck,
  Users,
  Package,
  CreditCard,
  Wallet,
  BarChart3,
  Sparkles,
  Bell,
  UserCog,
  Crown,
  Settings,
  LifeBuoy,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  Plus,
  Building2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { ROLE_LABELS } from '@/lib/permissions';
import { t, type AppLanguage } from '@/lib/i18n';
import type { PermissionKey } from '@/types/database';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionKey;
}

const NAV_SECTIONS: Array<{ heading: string; items: NavItem[] }> = [
  {
    heading: 'Overview',
    items: [
      { to: '/app/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      { to: '/app/ai', labelKey: 'nav.ai', icon: Sparkles, permission: 'ai.use' },
    ],
  },
  {
    heading: 'Sales & Documents',
    items: [
      { to: '/app/invoices', labelKey: 'nav.invoices', icon: FileText, permission: 'invoices.view' },
      { to: '/app/quotations', labelKey: 'nav.quotations', icon: FileCheck2, permission: 'quotations.view' },
      { to: '/app/proformas', labelKey: 'nav.proformas', icon: FileClock, permission: 'proformas.view' },
      { to: '/app/receipts', labelKey: 'nav.receipts', icon: Receipt, permission: 'receipts.view' },
      { to: '/app/credit-notes', labelKey: 'nav.credit_notes', icon: FileMinus2, permission: 'credit_notes.view' },
      { to: '/app/delivery-notes', labelKey: 'nav.delivery_notes', icon: Truck, permission: 'delivery_notes.view' },
    ],
  },
  {
    heading: 'Directory & Finance',
    items: [
      { to: '/app/customers', labelKey: 'nav.customers', icon: Users, permission: 'customers.view' },
      { to: '/app/products', labelKey: 'nav.products', icon: Package, permission: 'products.view' },
      { to: '/app/payments', labelKey: 'nav.payments', icon: CreditCard, permission: 'payments.view' },
      { to: '/app/expenses', labelKey: 'nav.expenses', icon: Wallet, permission: 'expenses.view' },
      { to: '/app/reports', labelKey: 'nav.reports', icon: BarChart3, permission: 'reports.view' },
    ],
  },
  {
    heading: 'Workspace',
    items: [
      { to: '/app/notifications', labelKey: 'nav.notifications', icon: Bell },
      { to: '/app/team', labelKey: 'nav.team', icon: UserCog, permission: 'team.view' },
      { to: '/app/subscription', labelKey: 'nav.subscription', icon: Crown, permission: 'subscription.view' },
      { to: '/app/settings', labelKey: 'nav.settings', icon: Settings, permission: 'settings.view' },
      { to: '/app/support', labelKey: 'nav.support', icon: LifeBuoy },
    ],
  },
];

export function AppLayout() {
  const navigate = useNavigate();
  const {
    profile,
    memberships,
    activeBusiness,
    activeRole,
    isSuperAdmin,
    switchBusiness,
    can,
    signOut,
  } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lang, setLang] = useState<AppLanguage>(activeBusiness?.language ?? 'en');

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#070a06] text-neutral-200">
      {/* Subtle Ambient Lime Glow */}
      <div
        className="pointer-events-none absolute -top-20 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full bg-[#a3d929]/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/app/dashboard" onClick={() => setSidebarOpen(false)}>
          <Logo variant="lime" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Glass Business Switcher */}
      <div className="relative border-b border-white/10 p-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 backdrop-blur-md">
          <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            <Building2 className="h-3 w-3 text-[#a3d929]" /> Active Workspace
          </label>
          <select
            value={activeBusiness?.id ?? ''}
            onChange={(e) => {
              if (e.target.value === '__new__') {
                navigate('/onboarding');
              } else {
                switchBusiness(e.target.value);
              }
            }}
            className="w-full rounded-lg border border-white/15 bg-[#0e150b] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-[#a3d929] focus:outline-none"
          >
            {memberships.map((m) => (
              <option key={m.business_id} value={m.business_id} className="bg-[#070a06] text-white">
                {m.business?.name} ({m.business?.default_currency})
              </option>
            ))}
            <option value="__new__" className="bg-[#070a06] text-[#a3d929]">
              + Add Another Business
            </option>
          </select>
          {activeRole ? (
            <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-400">
              <span className="truncate">Role: <strong className="text-neutral-200">{ROLE_LABELS[activeRole]}</strong></span>
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'sw' : 'en'))}
                className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-[#a3d929] transition hover:bg-white/10"
                title="Switch interface language (English / Swahili)"
              >
                {lang === 'en' ? 'EN' : 'SW'}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Navigation */}
      <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Application navigation">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(
            (item) => !item.permission || can(item.permission)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={section.heading}>
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                {section.heading}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all',
                          isActive
                            ? 'bg-[#a3d929] text-neutral-950 shadow-[0_4px_16px_rgba(163,217,41,0.28)]'
                            : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{t(item.labelKey, lang)}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}

        {isSuperAdmin ? (
          <div className="border-t border-white/10 pt-4">
            <Link
              to="/admin"
              className="flex items-center gap-2.5 rounded-xl border border-[#a3d929]/30 bg-[#a3d929]/10 px-3 py-2.5 text-xs font-bold text-[#a3d929] transition hover:bg-[#a3d929]/20"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Super Admin Console</span>
            </Link>
          </div>
        ) : null}
      </nav>

      {/* Footer Glass User Card */}
      <div className="relative border-t border-white/10 p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 backdrop-blur-md">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">
              {profile?.full_name || profile?.email}
            </p>
            <p className="truncate text-[11px] text-neutral-400">{profile?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-red-500/15 hover:text-red-300"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-[#f4f7f2] text-slate-900">
      {/* Subtle Ambient Page Gradients */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#a3d929]/12 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#070a06]/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw]">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              {activeBusiness?.logo_url ? (
                <img
                  src={activeBusiness.logo_url}
                  alt={activeBusiness.name}
                  className="hidden h-7 w-7 rounded-md border border-slate-200 bg-white object-contain p-0.5 sm:block"
                />
              ) : null}
              <span className="truncate text-sm font-bold tracking-tight text-slate-900">
                {activeBusiness?.name}
              </span>
              {activeBusiness?.default_currency ? (
                <span className="hidden rounded-full border border-[#a3d929]/40 bg-[#f6fbe9] px-2.5 py-0.5 text-[11px] font-bold text-[#3f5908] sm:inline-flex">
                  {activeBusiness.default_currency}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {can('ai.use') ? (
              <Link
                to="/app/ai"
                className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-[#a3d929] hover:bg-[#f6fbe9] sm:inline-flex"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#658f0e]" />
                Mac-Invoice AI
              </Link>
            ) : null}
            {can('invoices.create') ? (
              <Link
                to="/app/invoices/new"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#070a06] px-3.5 py-1.5 text-xs font-bold text-[#a3d929] shadow-sm transition hover:bg-[#162013]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Invoice</span>
              </Link>
            ) : null}
            <Link
              to="/app/notifications"
              className="rounded-full border border-slate-200/80 bg-white/90 p-2 text-slate-600 transition hover:border-[#a3d929] hover:text-slate-950"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
