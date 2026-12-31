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
import { Badge } from '@/components/ui/Badge';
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
    <div className="flex h-full flex-col bg-navy-950 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-navy-900 px-4">
        <Link to="/app/dashboard" onClick={() => setSidebarOpen(false)}>
          <Logo variant="light" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-md p-1.5 text-slate-400 hover:bg-navy-900 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Business switcher */}
      <div className="border-b border-navy-900 p-3">
        <label className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <Building2 className="h-3 w-3" /> Active Business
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
          className="w-full rounded-md border border-navy-800 bg-navy-900 px-2.5 py-1.5 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
        >
          {memberships.map((m) => (
            <option key={m.business_id} value={m.business_id}>
              {m.business?.name} ({m.business?.default_currency})
            </option>
          ))}
          <option value="__new__">+ Add Another Business</option>
        </select>
        {activeRole ? (
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Role: {ROLE_LABELS[activeRole]}</span>
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'sw' : 'en'))}
              className="rounded bg-navy-900 px-1.5 py-0.5 text-[10px] font-semibold text-navy-200 hover:bg-navy-800"
              title="Switch interface language (English / Swahili)"
            >
              {lang === 'en' ? 'EN' : 'SW'}
            </button>
          </div>
        ) : null}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Application navigation">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter(
            (item) => !item.permission || can(item.permission)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={section.heading}>
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                          'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-navy-900 hover:text-white'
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
          <div className="border-t border-navy-900 pt-4">
            <Link
              to="/admin"
              className="flex items-center gap-2.5 rounded-md bg-amber-500/10 px-2.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Super Admin Console</span>
            </Link>
          </div>
        ) : null}
      </nav>

      {/* Footer user card */}
      <div className="border-t border-navy-900 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {profile?.full_name || profile?.email}
            </p>
            <p className="truncate text-[11px] text-slate-400">{profile?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md p-1.5 text-slate-400 hover:bg-navy-900 hover:text-white"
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
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {sidebarOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-slate-800">
              {activeBusiness?.name}
            </span>
            {activeBusiness?.default_currency ? (
              <Badge variant="navy" className="hidden sm:inline-flex">
                {activeBusiness.default_currency}
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {can('invoices.create') ? (
              <Link
                to="/app/invoices/new"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-navy-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Invoice</span>
              </Link>
            ) : null}
            <Link
              to="/app/notifications"
              className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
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
