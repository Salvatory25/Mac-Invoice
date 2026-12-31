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
import { Button } from '@/components/ui/Button';
import { LoadingSpinner, PageHeader } from '@/components/ui/Feedback';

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

    // Open & overdue across all dates for accurate AR visibility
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

    // Monthly trend (last 6 months)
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

    // Top customers by invoiced amount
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

    // Status counts
    const statusCounts: Record<string, number> = {
      draft: 0,
      sent: 0,
      partially_paid: 0,
      paid: 0,
      overdue: 0,
      cancelled: 0,
    };
    invoices
      .filter((i) => i.currency === currencyFilter)
      .forEach((i) => {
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
    };
  }, [invoices, payments, expenses, range, currencyFilter]);

  if (invLoading || payLoading || expLoading) {
    return <LoadingSpinner label="Loading financial dashboard..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Dashboard"
        description={`Real-time operational metrics for ${activeBusiness?.name}. Invoiced amounts and collected cash are tracked separately.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              aria-label="Filter by currency"
            >
              {availableCurrencies.map((c) => (
                <option key={c} value={c}>
                  Currency: {c}
                </option>
              ))}
            </select>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as DatePreset)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              aria-label="Date range"
            >
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="this_year">This Year</option>
              <option value="custom">Custom Range</option>
            </select>
            {preset === 'custom' ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </div>
            ) : null}
            {can('invoices.create') ? (
              <Link to="/app/invoices/new">
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" /> Create Invoice
                </Button>
              </Link>
            ) : null}
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Total Invoiced (Issued)"
          value={formatMoney(stats.totalInvoiced, currencyFilter)}
          sublabel={`${range.from} to ${range.to}`}
          icon={<FileText className="h-4 w-4 text-navy-700" />}
        />
        <KpiCard
          label="Cash Collected (Net of Refunds)"
          value={formatMoney(stats.totalCollected, currencyFilter)}
          sublabel="Confirmed payments received"
          icon={<Banknote className="h-4 w-4 text-emerald-600" />}
          accent="text-emerald-700"
        />
        <KpiCard
          label="Outstanding Receivables"
          value={formatMoney(stats.outstandingBalance, currencyFilter)}
          sublabel="All open unpaid balances"
          icon={<Clock className="h-4 w-4 text-blue-600" />}
        />
        <KpiCard
          label={`Overdue Invoices (${stats.overdueCount})`}
          value={formatMoney(stats.overdueTotal, currencyFilter)}
          sublabel="Past due date with balance"
          icon={<AlertTriangle className="h-4 w-4 text-red-600" />}
          accent={stats.overdueTotal > 0 ? 'text-red-700' : undefined}
        />
        <KpiCard
          label="Operating Expenses"
          value={formatMoney(stats.totalExpenses, currencyFilter)}
          sublabel={`${range.from} to ${range.to}`}
          icon={<Wallet className="h-4 w-4 text-amber-600" />}
        />
        <KpiCard
          label="Est. Net Operating Cash Result"
          value={formatMoney(stats.netOperating, currencyFilter)}
          sublabel="Cash Collected minus Operating Expenses"
          icon={<TrendingUp className="h-4 w-4 text-navy-900" />}
          accent={stats.netOperating >= 0 ? 'text-navy-900' : 'text-red-700'}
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value: number) => formatMoney(value, currencyFilter)}
                    contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#e2e8f0' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="invoiced" name="Invoiced" fill="#0b1d3a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name="Cash Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Invoice Status Breakdown" description={`Distribution in ${currencyFilter}`} />
          <CardBody className="space-y-3">
            {Object.entries(stats.statusCounts).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between text-sm">
                <Badge variant={statusBadgeVariant(status)}>{formatStatusLabel(status)}</Badge>
                <span className="font-semibold tabular-nums text-slate-900">{count}</span>
              </div>
            ))}
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Top Customers
              </p>
              {stats.topCustomers.length === 0 ? (
                <p className="text-xs text-slate-500">No issued invoices yet.</p>
              ) : (
                <div className="space-y-2">
                  {stats.topCustomers.map((c) => (
                    <Link
                      key={c.id}
                      to={`/app/customers/${c.id}`}
                      className="flex items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-slate-50"
                    >
                      <span className="truncate font-medium text-slate-800">{c.name}</span>
                      <span className="ml-2 shrink-0 font-semibold tabular-nums text-navy-900">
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
        <Card>
          <CardHeader
            title="Recent Invoices"
            action={
              <Link to="/app/invoices" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Invoice #</th>
                  <th className="px-4 py-2.5 font-medium">Customer</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.slice(0, 6).map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-navy-900">
                      <Link to={`/app/invoices/${inv.id}`} className="hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {inv.customer?.company_name || inv.customer?.name || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={statusBadgeVariant(inv.status)}>{formatStatusLabel(inv.status)}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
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

        <Card>
          <CardHeader
            title="Recent Payments"
            action={
              <Link to="/app/payments" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Customer</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.slice(0, 6).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {p.customer?.company_name || p.customer?.name || '—'}
                    </td>
                    <td className="px-4 py-2.5 capitalize text-slate-600">
                      {p.payment_method.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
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
  accent,
}: {
  label: string;
  value: string;
  sublabel: string;
  icon: React.ReactNode;
  accent?: string;
}) {
  return (
    <Card>
      <CardBody className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className={`mt-1.5 text-xl font-bold tabular-nums text-slate-900 ${accent ?? ''}`}>
            {value}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{sublabel}</p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50 p-2">{icon}</div>
      </CardBody>
    </Card>
  );
}
