import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  Banknote,
  Clock,
  AlertTriangle,
  Wallet,
  TrendingUp,
  Plus,
  ArrowRight,
  Sparkles,
  CreditCard,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import { listInvoices } from '@/services/documentService';
import { listExpenses, listPayments } from '@/services/financeService';
import { formatMoney, toDecimal, roundMoney } from '@/lib/money';
import { formatDate, todayISO } from '@/lib/utils';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/Feedback';

type DatePreset = 'today' | 'this_week' | 'this_month' | 'last_month' | 'this_year' | 'custom';

function getDateRange(preset: DatePreset, customFrom: string, customTo: string): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = todayISO();

  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'this_week': {
      const day = now.getDay();
      const diff = day === 0 ? 6 : day - 1;
      const start = new Date(now);
      start.setDate(now.getDate() - diff);
      return { from: start.toISOString().slice(0, 10), to: today };
    }
    case 'this_month':
      return { from: new Date(y, m, 1).toISOString().slice(0, 10), to: today };
    case 'last_month':
      return {
        from: new Date(y, m - 1, 1).toISOString().slice(0, 10),
        to: new Date(y, m, 0).toISOString().slice(0, 10),
      };
    case 'this_year':
      return { from: `${y}-01-01`, to: today };
    case 'custom':
      return { from: customFrom || `${y}-01-01`, to: customTo || today };
  }
}

export function DashboardPage() {
  const { activeBusiness, can } = useAuth();
  const businessId = activeBusiness?.id ?? '';
  const defaultCurrency = activeBusiness?.default_currency ?? 'TZS';

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [customFrom, setCustomFrom] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [customTo, setCustomTo] = useState(() => todayISO());
  const [currencyFilter, setCurrencyFilter] = useState<string>(defaultCurrency);

  const { data: invoices = [], isLoading: invLoading } = useQuery({
    queryKey: ['invoices', businessId],
    queryFn: () => listInvoices(businessId),
    enabled: Boolean(businessId),
  });

  const { data: payments = [], isLoading: payLoading } = useQuery({
    queryKey: ['payments', businessId],
    queryFn: () => listPayments(businessId),
    enabled: Boolean(businessId),
  });

  const { data: expenses = [], isLoading: expLoading } = useQuery({
    queryKey: ['expenses', businessId],
    queryFn: () => listExpenses(businessId),
    enabled: Boolean(businessId),
  });

  const range = useMemo(() => getDateRange(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>([defaultCurrency]);
    invoices.forEach((i) => set.add(i.currency));
    payments.forEach((p) => set.add(p.currency));
    expenses.forEach((e) => set.add(e.currency));
    return Array.from(set);
  }, [defaultCurrency, invoices, payments, expenses]);

  const stats = useMemo(() => {
    const filteredInvoices = invoices.filter(
      (i) =>
        i.currency === currencyFilter &&
        i.status !== 'cancelled' &&
        i.status !== 'draft' &&
        i.issue_date >= range.from &&
        i.issue_date <= range.to
    );

    const filteredPayments = payments.filter(
      (p) =>
        p.currency === currencyFilter &&
        ['confirmed', 'partially_refunded', 'refunded'].includes(p.status) &&
        p.payment_date >= range.from &&
        p.payment_date <= range.to
    );

    const filteredExpenses = expenses.filter(
      (e) =>
        e.currency === currencyFilter &&
        e.expense_date >= range.from &&
        e.expense_date <= range.to
    );

    const totalInvoiced = roundMoney(
      filteredInvoices.reduce((acc, i) => acc.plus(toDecimal(i.total_amount)), toDecimal(0))
    );
    const totalCollected = roundMoney(
      filteredPayments.reduce(
        (acc, p) => acc.plus(toDecimal(p.amount).minus(toDecimal(p.refunded_amount))),
        toDecimal(0)
      )
    );
    const totalExpenses = roundMoney(
      filteredExpenses.reduce((acc, e) => acc.plus(toDecimal(e.amount)), toDecimal(0))
    );
    const netOperating = roundMoney(toDecimal(totalCollected).minus(toDecimal(totalExpenses)));

    const openInvoices = invoices.filter(
      (i) =>
        i.currency === currencyFilter &&
        ['sent', 'partially_paid', 'overdue'].includes(i.status) &&
        Number(i.balance_due) > 0
    );
    const outstandingBalance = roundMoney(
      openInvoices.reduce((acc, i) => acc.plus(toDecimal(i.balance_due)), toDecimal(0))
    );
    const overdueInvoices = openInvoices.filter((i) => i.status === 'overdue');
    const overdueTotal = roundMoney(
      overdueInvoices.reduce((acc, i) => acc.plus(toDecimal(i.balance_due)), toDecimal(0))
    );

    const months: Array<{ key: string; label: string; invoiced: number; collected: number; expenses: number }> = [];
    const now = new Date();
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const invSum = roundMoney(
        invoices
          .filter(
            (i) =>
              i.currency === currencyFilter &&
              i.status !== 'cancelled' &&
              i.status !== 'draft' &&
              i.issue_date.startsWith(key)
          )
          .reduce((acc, i) => acc.plus(toDecimal(i.total_amount)), toDecimal(0))
      );
      const paySum = roundMoney(
        payments
          .filter(
            (p) =>
              p.currency === currencyFilter &&
              ['confirmed', 'partially_refunded', 'refunded'].includes(p.status) &&
              p.payment_date.startsWith(key)
          )
          .reduce((acc, p) => acc.plus(toDecimal(p.amount).minus(toDecimal(p.refunded_amount))), toDecimal(0))
      );
      const expSum = roundMoney(
        expenses
          .filter((e) => e.currency === currencyFilter && e.expense_date.startsWith(key))
          .reduce((acc, e) => acc.plus(toDecimal(e.amount)), toDecimal(0))
      );
      months.push({ key, label, invoiced: invSum, collected: paySum, expenses: expSum });
    }

    const customerMap = new Map<string, { name: string; invoiced: number; balance: number }>();
    for (const inv of invoices.filter((i) => i.currency === currencyFilter && i.status !== 'cancelled' && i.status !== 'draft')) {
      const name = inv.customer?.company_name || inv.customer?.name || inv.customer_snapshot?.name || 'Customer';
      const existing = customerMap.get(inv.customer_id) ?? { name, invoiced: 0, balance: 0 };
      existing.invoiced = roundMoney(toDecimal(existing.invoiced).plus(toDecimal(inv.total_amount)));
      existing.balance = roundMoney(toDecimal(existing.balance).plus(toDecimal(inv.balance_due)));
      customerMap.set(inv.customer_id, existing);
    }
    const topCustomers = Array.from(customerMap.entries())
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.invoiced - a.invoiced)
      .slice(0, 5);

    const statusCounts: Record<string, number> = {
      draft: 0,
      sent: 0,
      partially_paid: 0,
      paid: 0,
      overdue: 0,
      cancelled: 0,
    };
    const currencyInvoices = invoices.filter((i) => i.currency === currencyFilter);
    currencyInvoices.forEach((i) => {
      statusCounts[i.status] = (statusCounts[i.status] ?? 0) + 1;
    });

    return {
      totalInvoiced,
      totalCollected,
      outstandingBalance,
      overdueTotal,
      overdueCount: overdueInvoices.length,
      totalExpenses,
      netOperating,
      months,
      topCustomers,
      statusCounts,
      totalCurrencyInvoices: Math.max(currencyInvoices.length, 1),
    };
  }, [invoices, payments, expenses, range, currencyFilter]);

  if (invLoading || payLoading || expLoading) {
    return <LoadingSpinner label="Loading financial dashboard..." />;
  }

  return (
    <div className="space-y-6">
      {/* Executive Obsidian Glass Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#070a06] p-6 text-white shadow-[0_20px_50px_rgba(7,10,6,0.22)] sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#a3d929]/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#a3d929]/30 bg-[#a3d929]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#a3d929]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a3d929]" />
              Live Financial Command Center
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {activeBusiness?.name}
            </h1>
            <p className="max-w-xl text-xs text-neutral-400 sm:text-sm">
              Real-time revenue, cash collections, receivables, and operating expenses — tracked separately with zero floating-point drift.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {can('invoices.create') ? (
                <Link
                  to="/app/invoices/new"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#a3d929] px-4 py-2 text-xs font-extrabold text-neutral-950 shadow-[0_4px_20px_rgba(163,217,41,0.35)] transition hover:bg-[#b5e644]"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Invoice
                </Link>
              ) : null}
              {can('payments.view') ? (
                <Link
                  to="/app/payments"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/10"
                >
                  <CreditCard className="h-3.5 w-3.5 text-[#a3d929]" /> Record Payment
                </Link>
              ) : null}
              {can('ai.use') ? (
                <Link
                  to="/app/ai"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/10"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#a3d929]" /> Ask Mac-Invoice AI
                </Link>
              ) : null}
            </div>
          </div>

          {/* Glass Filter Controls */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] p-3 backdrop-blur-xl">
            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#0e150b] px-3 py-2 text-xs font-semibold text-white focus:border-[#a3d929] focus:outline-none"
              aria-label="Filter by currency"
            >
              {availableCurrencies.map((c) => (
                <option key={c} value={c} className="bg-[#070a06]">
                  Currency: {c}
                </option>
              ))}
            </select>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as DatePreset)}
              className="rounded-xl border border-white/15 bg-[#0e150b] px-3 py-2 text-xs font-semibold text-white focus:border-[#a3d929] focus:outline-none"
              aria-label="Date range"
            >
              <option value="today" className="bg-[#070a06]">Today</option>
              <option value="this_week" className="bg-[#070a06]">This Week</option>
              <option value="this_month" className="bg-[#070a06]">This Month</option>
              <option value="last_month" className="bg-[#070a06]">Last Month</option>
              <option value="this_year" className="bg-[#070a06]">This Year</option>
              <option value="custom" className="bg-[#070a06]">Custom Range</option>
            </select>
            {preset === 'custom' ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#0e150b] px-2.5 py-1.5 text-xs text-white"
                />
                <span className="text-xs text-neutral-400">to</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#0e150b] px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Glassmorphic KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Total Invoiced (Issued)"
          value={formatMoney(stats.totalInvoiced, currencyFilter)}
          sublabel={`${range.from} to ${range.to}`}
          icon={<FileText className="h-4 w-4 text-[#070a06]" />}
          iconBg="bg-[#a3d929]/25 border-[#a3d929]/40"
        />
        <KpiCard
          label="Cash Collected (Net of Refunds)"
          value={formatMoney(stats.totalCollected, currencyFilter)}
          sublabel="Confirmed payments received"
          icon={<Banknote className="h-4 w-4 text-emerald-700" />}
          iconBg="bg-emerald-50 border-emerald-200"
          accent="text-emerald-700"
        />
        <KpiCard
          label="Outstanding Receivables"
          value={formatMoney(stats.outstandingBalance, currencyFilter)}
          sublabel="All open unpaid balances"
          icon={<Clock className="h-4 w-4 text-sky-700" />}
          iconBg="bg-sky-50 border-sky-200"
        />
        <KpiCard
          label={`Overdue Invoices (${stats.overdueCount})`}
          value={formatMoney(stats.overdueTotal, currencyFilter)}
          sublabel="Past due date with balance"
          icon={<AlertTriangle className="h-4 w-4 text-red-600" />}
          iconBg="bg-red-50 border-red-200"
          accent={stats.overdueTotal > 0 ? 'text-red-700' : undefined}
        />
        <KpiCard
          label="Operating Expenses"
          value={formatMoney(stats.totalExpenses, currencyFilter)}
          sublabel={`${range.from} to ${range.to}`}
          icon={<Wallet className="h-4 w-4 text-amber-700" />}
          iconBg="bg-amber-50 border-amber-200"
        />
        <KpiCard
          label="Est. Net Operating Cash Result"
          value={formatMoney(stats.netOperating, currencyFilter)}
          sublabel="Cash Collected minus Operating Expenses"
          icon={<TrendingUp className="h-4 w-4 text-[#a3d929]" />}
          iconBg="bg-[#070a06] border-[#070a06]"
          accent={stats.netOperating >= 0 ? 'text-[#070a06]' : 'text-red-700'}
        />
      </div>

      {/* Charts + Status Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="6-Month Financial Trend"
            description={`Invoiced vs. Cash Collected vs. Operating Expenses (${currencyFilter})`}
          />
          <CardBody>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value: number) => formatMoney(value, currencyFilter)}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '12px',
                      backgroundColor: '#070a06',
                      borderColor: 'rgba(163,217,41,0.3)',
                      color: '#ffffff',
                    }}
                    itemStyle={{ color: '#ffffff' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="invoiced" name="Invoiced" fill="#111810" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="collected" name="Cash Collected" fill="#84cc16" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Invoice Status Breakdown" description={`Distribution in ${currencyFilter}`} />
          <CardBody className="space-y-3">
            {Object.entries(stats.statusCounts).map(([status, count]) => {
              const pct = Math.round((count / stats.totalCurrencyInvoices) * 100);
              return (
                <div key={status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <Badge variant={statusBadgeVariant(status)}>{formatStatusLabel(status)}</Badge>
                    <span className="font-bold tabular-nums text-slate-900">{count}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#070a06] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Top Customers
              </p>
              {stats.topCustomers.length === 0 ? (
                <p className="text-xs text-slate-500">No issued invoices yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {stats.topCustomers.map((c) => (
                    <Link
                      key={c.id}
                      to={`/app/customers/${c.id}`}
                      className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition hover:bg-[#f6fbe9]"
                    >
                      <span className="truncate font-semibold text-slate-800">{c.name}</span>
                      <span className="ml-2 shrink-0 font-bold tabular-nums text-[#070a06]">
                        {formatMoney(c.invoiced, currencyFilter)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Recent Invoices & Recent Payments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            title="Recent Invoices"
            action={
              <Link to="/app/invoices" className="inline-flex items-center gap-1 text-xs font-bold text-[#4d7009] hover:underline">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Invoice #</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.slice(0, 6).map((inv) => (
                  <tr key={inv.id} className="transition hover:bg-[#f6fbe9]/60">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <Link to={`/app/invoices/${inv.id}`} className="hover:text-[#4d7009] hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {inv.customer?.company_name || inv.customer?.name || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(inv.status)}>{formatStatusLabel(inv.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {formatMoney(inv.total_amount, inv.currency)}
                    </td>
                  </tr>
                ))}
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No invoices recorded yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Recent Payments"
            action={
              <Link to="/app/payments" className="inline-flex items-center gap-1 text-xs font-bold text-[#4d7009] hover:underline">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">Method</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.slice(0, 6).map((p) => (
                  <tr key={p.id} className="transition hover:bg-[#f6fbe9]/60">
                    <td className="px-4 py-3 text-slate-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {p.customer?.company_name || p.customer?.name || '—'}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600">
                      {p.payment_method.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-700">
                      {formatMoney(p.amount, p.currency)}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sublabel,
  icon,
  iconBg,
  accent,
}: {
  label: string;
  value: string;
  sublabel: string;
  icon: React.ReactNode;
  iconBg: string;
  accent?: string;
}) {
  return (
    <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-[#a3d929]/50">
      <CardBody className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className={`mt-2 text-2xl font-extrabold tracking-tight tabular-nums text-slate-950 ${accent ?? ''}`}>
            {value}
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-slate-400">{sublabel}</p>
        </div>
        <div className={`rounded-xl border p-2.5 shadow-sm transition-transform group-hover:scale-105 ${iconBg}`}>
          {icon}
        </div>
      </CardBody>
    </Card>
  );
}
