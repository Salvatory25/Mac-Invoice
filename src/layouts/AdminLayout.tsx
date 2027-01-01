import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  BarChart3,
  Building2,
  Users,
  Layers,
  CreditCard,
  LifeBuoy,
  ScrollText,
  ArrowLeft,
  Menu,
  X,
  LogOut,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { cn } from '@/lib/utils';

const adminNav = [
  { to: '/admin', label: 'Platform Overview', icon: BarChart3, end: true },
  { to: '/admin/subscriptions', label: 'Billing & Verifications', icon: CreditCard },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/businesses', label: 'Businesses (Tenants)', icon: Building2 },
  { to: '/admin/plans', label: 'Plans & Pricing', icon: Layers },
  { to: '/admin/support', label: 'Support Tickets', icon: LifeBuoy },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#070a06] text-neutral-200">
      <div
        className="pointer-events-none absolute -top-20 left-1/2 h-48 w-64 -translate-x-1/2 rounded-full bg-[#a3d929]/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/admin" onClick={() => setDrawerOpen(false)}>
          <Logo variant="lime" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Close admin menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative border-b border-white/10 px-4 py-3.5">
        <div className="rounded-xl border border-[#a3d929]/25 bg-[#a3d929]/10 p-3 backdrop-blur-md">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#a3d929]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Super Admin Console
          </div>
          {profile?.email ? (
            <p className="mt-1 truncate text-[11px] text-neutral-300">{profile.email}</p>
          ) : null}
        </div>
      </div>

      <nav className="relative flex-1 space-y-1 overflow-y-auto p-3" aria-label="Super Admin Navigation">
        {adminNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all',
                  isActive
                    ? 'bg-[#a3d929] text-neutral-950 shadow-[0_4px_16px_rgba(163,217,41,0.28)]'
                    : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="relative space-y-1.5 border-t border-white/10 p-3">
        <Link
          to="/app/dashboard"
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-neutral-200 transition hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4 text-[#a3d929]" />
          Business App
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-400 transition hover:bg-red-500/15 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-[#f4f7f2] text-slate-900">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#a3d929]/12 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 md:block">{sidebar}</aside>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#070a06]/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw]">{sidebar}</div>
        </div>
      ) : null}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#a3d929]" />
              <p className="text-sm font-bold tracking-tight text-slate-900">
                MacTech Digital — Platform Administration
              </p>
            </div>
          </div>
          <Link
            to="/admin/subscriptions"
            className="rounded-full bg-[#070a06] px-4 py-1.5 text-xs font-bold text-[#a3d929] shadow-sm transition hover:bg-[#162013]"
          >
            Payment Queue
          </Link>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
