import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useAuth } from '@/contexts/AuthContext';

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features', end: false },
  { to: '/pricing', label: 'Pricing', end: false },
  { to: '/faq', label: 'How it works?', end: false },
  { to: '/contact', label: 'Contact', end: false },
];

export function PublicLayout() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-900">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b1008]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <Logo variant="lime" />
          </Link>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive ? 'text-[#a3d929]' : 'text-neutral-300 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <Link
                to="/app/dashboard"
                className="rounded-full bg-[#a3d929] px-5 py-2 text-xs font-semibold text-neutral-950 transition-colors hover:bg-[#b5e644]"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#a3d929] px-5 py-2 text-xs font-semibold text-neutral-950 transition-colors hover:bg-[#b5e644]"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-md p-2 text-neutral-300 hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-white/10 bg-[#0b1008] px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1.5">
              {navLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-white/10"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
                {user ? (
                  <Link
                    to="/app/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full bg-[#a3d929] py-2.5 text-center text-xs font-semibold text-neutral-950"
                  >
                    Open Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-full border border-white/20 py-2.5 text-center text-xs font-medium text-white"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-full bg-[#a3d929] py-2.5 text-center text-xs font-semibold text-neutral-950"
                    >
                      Start Free Trial
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 bg-[#0a0d08] text-neutral-400">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="space-y-3">
            <Logo variant="lime" showTagline />
            <p className="text-xs leading-relaxed text-neutral-400">
              Multi-tenant SaaS invoicing, quotations, payment tracking, expenses, and AI-assisted
              financial clarity built by MacTech Digital.
            </p>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">Product</h4>
            <ul className="space-y-2.5 text-xs">
              <li><Link to="/features" className="hover:text-[#a3d929]">Features</Link></li>
              <li><Link to="/pricing" className="hover:text-[#a3d929]">Pricing</Link></li>
              <li><Link to="/faq" className="hover:text-[#a3d929]">How It Works</Link></li>
              <li><Link to="/register" className="hover:text-[#a3d929]">Start Free Trial</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">Company</h4>
            <ul className="space-y-2.5 text-xs">
              <li><Link to="/about" className="hover:text-[#a3d929]">About Mac-Invoice</Link></li>
              <li><Link to="/contact" className="hover:text-[#a3d929]">Contact Us</Link></li>
              <li><Link to="/terms" className="hover:text-[#a3d929]">Terms of Service</Link></li>
              <li><Link to="/privacy" className="hover:text-[#a3d929]">Privacy Policy</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">MacTech Digital</h4>
            <p className="text-xs leading-relaxed text-neutral-400">
              Dar es Salaam, Tanzania
              <br />
              East Africa &amp; International SaaS
              <br />
              support@mactechdigital.co.tz
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-neutral-500">
          © {new Date().getFullYear()} MacTech Digital. All rights reserved. Mac-Invoice™.
        </div>
      </footer>
    </div>
  );
}
