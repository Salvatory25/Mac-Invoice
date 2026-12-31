import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listInvoices } from '@/services/documentService';
import { listExpenses, listPayments } from '@/services/financeService';
import { formatMoney, roundMoney, toDecimal } from '@/lib/money';
import { exportToCsv, formatDate, getPaymentMethodLabel, todayISO } from '@/lib/utils';
import { PageHeader, Alert, LoadingSpinner } from '@/components/ui/Feedback';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';

type ReportTab = 'sales' | 'payments' | 'outstanding' | 'overdue' | 'expenses';

export function ReportsPage() {
  const { activeBusiness, can } = useAuth();
  const businessId = activeBusiness?.id ?? '';
  const defaultCurrency = activeBusiness?.default_currency ?? 'TZS';

  const [tab, setTab] = useState<ReportTab>('sales');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [fromDate, setFromDate] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState(() => todayISO());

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

  const filteredSales = useMemo(
    () =>
      invoices.filter(
        (i) =>
          i.currency === currency &&
          i.status !== 'draft' &&
          i.status !== 'cancelled' &&
          i.issue_date >= fromDate &&
          i.issue_date <= toDate
      ),
    [invoices, currency, fromDate, toDate]
  );

  const filteredPayments = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.currency === currency &&
          p.payment_date >= fromDate &&
          p.payment_date <= toDate
      ),
    [payments, currency, fromDate, toDate]
  );

  const filteredOutstanding = useMemo(
    () =>
      invoices.filter(
        (i) =>
          i.currency === currency &&
          ['sent', 'partially_paid', 'overdue'].includes(i.status) &&
          Number(i.balance_due) > 0
      ),
    [invoices, currency]
  );

  const filteredOverdue = useMemo(
    () => filteredOutstanding.filter((i) => i.status === 'overdue'),
    [filteredOutstanding]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter(
        (e) =>
          e.currency === currency &&
          e.expense_date >= fromDate &&
          e.expense_date <= toDate
      ),
    [expenses, currency, fromDate, toDate]
  );

  const summary = useMemo(() => {
    const invoiced = roundMoney(
      filteredSales.reduce((a, i) => a.plus(toDecimal(i.total_amount)), toDecimal(0))
    );
    const collected = roundMoney(
      filteredPayments.reduce(
        (a, p) => a.plus(toDecimal(p.amount).minus(toDecimal(p.refunded_amount))),
        toDecimal(0)
      )
    );
    const exp = roundMoney(
      filteredExpenses.reduce((a, e) => a.plus(toDecimal(e.amount)), toDecimal(0))
    );
    const outstanding = roundMoney(
      filteredOutstanding.reduce((a, i) => a.plus(toDecimal(i.balance_due)), toDecimal(0))
    );
    return {
      invoiced,
      collected,
      exp,
      outstanding,
      netCash: roundMoney(toDecimal(collected).minus(toDecimal(exp))),
    };
  }, [filteredSales, filteredPayments, filteredExpenses, filteredOutstanding]);

  const handleExportCsv = () => {
    if (tab === 'sales' || tab === 'outstanding' || tab === 'overdue') {
      const list =
        tab === 'sales' ? filteredSales : tab === 'outstanding' ? filteredOutstanding : filteredOverdue;
      exportToCsv(
        `mac-invoice-${tab}-report-${fromDate}-to-${toDate}`,
        ['Invoice #', 'Customer', 'Issue Date', 'Due Date', 'Status', 'Currency', 'Total', 'Paid', 'Balance'],
        list.map((i) => [
          i.invoice_number,
          i.customer?.company_name || i.customer?.name || '',
          i.issue_date,
          i.due_date,
          i.status,
          i.currency,
          i.total_amount,
          i.amount_paid,
          i.balance_due,
        ])
      );
    } else if (tab === 'payments') {
      exportToCsv(
        `mac-invoice-payments-report-${fromDate}-to-${toDate}`,
        ['Date', 'Invoice #', 'Customer', 'Method', 'Reference', 'Status', 'Currency', 'Amount', 'Refunded'],
        filteredPayments.map((p) => [
          p.payment_date,
          p.invoice?.invoice_number || '',
          p.customer?.company_name || p.customer?.name || '',
          p.payment_method,
          p.reference_number || '',
          p.status,
          p.currency,
          p.amount,
          p.refunded_amount,
        ])
      );
    } else {
      exportToCsv(
        `mac-invoice-expenses-report-${fromDate}-to-${toDate}`,
        ['Date', 'Description', 'Supplier', 'Category', 'Method', 'Currency', 'Amount'],
        filteredExpenses.map((e) => [
          e.expense_date,
          e.description,
          e.supplier_name || '',
          e.category?.name || '',
          e.payment_method,
          e.currency,
          e.amount,
        ])
      );
    }
  };

  if (invLoading || payLoading || expLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports"
        description="Operational summaries generated directly from authorized database records. Multi-currency figures are never combined without currency filtering."
        actions={
          <div className="no-print flex items-center gap-2">
            {can('reports.export') ? (
              <Button variant="outline" size="sm" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
          </div>
        }
      />

      <Alert variant="info" title="Operational Financial Summary">
        These reports provide real-time operational visibility into invoiced revenue, cash collected,
        receivables, and operating expenses. They are operational management summaries and do not
        replace audited statutory accounting or tax filings.
      </Alert>

      {/* Filters */}
      <Card className="no-print p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['sales', 'Sales & Invoices'],
                ['payments', 'Cash Collections'],
                ['outstanding', 'Outstanding Balances'],
                ['overdue', 'Overdue Invoices'],
                ['expenses', 'Operating Expenses'],
              ] as Array<[ReportTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  tab === key ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-md border border-slate-300 px-2.5 py-1.5"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-md border border-slate-300 px-2.5 py-1.5"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
            >
              {['TZS', 'KES', 'UGX', 'RWF', 'USD', 'EUR', 'GBP'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryTile label="Invoiced Revenue" value={formatMoney(summary.invoiced, currency)} />
        <SummaryTile label="Net Cash Collected" value={formatMoney(summary.collected, currency)} />
        <SummaryTile label="Open Receivables" value={formatMoney(summary.outstanding, currency)} />
        <SummaryTile label="Operating Expenses" value={formatMoney(summary.exp, currency)} />
        <SummaryTile label="Est. Net Operating Cash" value={formatMoney(summary.netCash, currency)} />
      </div>

      {/* Report Table */}
      <Card className="print-container overflow-hidden">
        <CardHeader
          title={`${tab.charAt(0).toUpperCase() + tab.slice(1)} Report (${currency})`}
          description={`Period: ${formatDate(fromDate)} — ${formatDate(toDate)}`}
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            {tab === 'sales' || tab === 'outstanding' || tab === 'overdue' ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Invoice #</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Issue Date</th>
                    <th className="px-4 py-2.5">Due Date</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(tab === 'sales'
                    ? filteredSales
                    : tab === 'outstanding'
                      ? filteredOutstanding
                      : filteredOverdue
                  ).map((i) => (
                    <tr key={i.id}>
                      <td className="px-4 py-2.5 font-semibold text-navy-900">{i.invoice_number}</td>
                      <td className="px-4 py-2.5">{i.customer?.company_name || i.customer?.name}</td>
                      <td className="px-4 py-2.5">{formatDate(i.issue_date)}</td>
                      <td className="px-4 py-2.5">{formatDate(i.due_date)}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={statusBadgeVariant(i.status)}>{formatStatusLabel(i.status)}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatMoney(i.total_amount, i.currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {formatMoney(i.balance_due, i.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : tab === 'payments' ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Invoice #</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Method</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-right">Refunded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5">{formatDate(p.payment_date)}</td>
                      <td className="px-4 py-2.5 font-medium">{p.invoice?.invoice_number || '—'}</td>
                      <td className="px-4 py-2.5">{p.customer?.company_name || p.customer?.name}</td>
                      <td className="px-4 py-2.5">{getPaymentMethodLabel(p.payment_method)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                        {formatMoney(p.amount, p.currency)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-red-600">
                        {p.refunded_amount > 0 ? formatMoney(p.refunded_amount, p.currency) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Description</th>
                    <th className="px-4 py-2.5">Supplier</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-2.5">{formatDate(e.expense_date)}</td>
                      <td className="px-4 py-2.5 font-medium">{e.description}</td>
                      <td className="px-4 py-2.5">{e.supplier_name || '—'}</td>
                      <td className="px-4 py-2.5">{e.category?.name || 'Uncategorized'}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {formatMoney(e.amount, e.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-base font-bold tabular-nums text-slate-900">{value}</p>
    </Card>
  );
}
