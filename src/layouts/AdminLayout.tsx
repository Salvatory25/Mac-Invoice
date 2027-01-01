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
    <div className="flex h-full flex-col bg-[#070a06] text-neutral-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to="/admin" onClick={() => setDrawerOpen(false)}>
          <Logo variant="lime" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="rounded-md p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Close admin menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-white/10 px-4 py-3">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#a3d929]/15 px-3 py-1 text-[11px] font-bold text-[#a3d929]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Super Admin Console
        </div>
        {profile?.email ? (
          <p className="mt-1.5 truncate text-[11px] text-neutral-400">{profile.email}</p>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Super Admin Navigation">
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
                  'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors',
                  isActive
                    ? 'bg-[#a3d929] text-neutral-950 shadow-sm'
                    : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          to="/app/dashboard"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-300 hover:bg-white/5 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Business App
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-400 hover:bg-red-500/10 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 md:block">{sidebar}</aside>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 w-64 max-w-[82vw]">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-sm font-bold text-slate-900">
              MacTech Digital — Platform Administration
            </p>
          </div>
          <Link
            to="/admin/subscriptions"
            className="rounded-full bg-[#a3d929] px-3.5 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-[#b5e644]"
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
