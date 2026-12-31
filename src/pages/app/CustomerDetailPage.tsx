import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getCustomer } from '@/services/coreService';
import { listInvoices, listQuotations } from '@/services/documentService';
import { listPayments } from '@/services/financeService';
import { formatMoney, roundMoney, toDecimal } from '@/lib/money';
import { formatDate, exportToCsv } from '@/lib/utils';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner, Alert } from '@/components/ui/Feedback';

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { activeBusiness } = useAuth();
  const businessId = activeBusiness?.id ?? '';
  const currency = activeBusiness?.default_currency ?? 'TZS';

  const { data: customer, isLoading } = useQuery({
    queryKey: ['customer', businessId, id],
    queryFn: () => getCustomer(businessId, id!),
    enabled: Boolean(businessId && id),
  });

  const { data: allInvoices = [] } = useQuery({
    queryKey: ['invoices', businessId],
    queryFn: () => listInvoices(businessId),
    enabled: Boolean(businessId),
  });

  const { data: allQuotations = [] } = useQuery({
    queryKey: ['quotations', businessId],
    queryFn: () => listQuotations(businessId),
    enabled: Boolean(businessId),
  });

  const { data: allPayments = [] } = useQuery({
    queryKey: ['payments', businessId],
    queryFn: () => listPayments(businessId),
    enabled: Boolean(businessId),
  });

  const customerInvoices = useMemo(
    () => allInvoices.filter((i) => i.customer_id === id),
    [allInvoices, id]
  );
  const customerQuotations = useMemo(
    () => allQuotations.filter((q) => q.customer_id === id),
    [allQuotations, id]
  );
  const customerPayments = useMemo(
    () => allPayments.filter((p) => p.customer_id === id),
    [allPayments, id]
  );

  const summary = useMemo(() => {
    const active = customerInvoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft');
    const invoiced = roundMoney(active.reduce((a, i) => a.plus(toDecimal(i.total_amount)), toDecimal(0)));
    const paid = roundMoney(active.reduce((a, i) => a.plus(toDecimal(i.amount_paid)), toDecimal(0)));
    const balance = roundMoney(active.reduce((a, i) => a.plus(toDecimal(i.balance_due)), toDecimal(0)));
    return { invoiced, paid, balance };
  }, [customerInvoices]);

  const handleExportStatement = () => {
    if (!customer) return;
    exportToCsv(
      `statement-${customer.name.toLowerCase().replace(/\s+/g, '-')}`,
      ['Date', 'Document', 'Status', 'Currency', 'Total', 'Paid', 'Balance Due'],
      customerInvoices.map((i) => [
        i.issue_date,
        i.invoice_number,
        i.status,
        i.currency,
        i.total_amount,
        i.amount_paid,
        i.balance_due,
      ])
    );
  };

  if (isLoading) return <LoadingSpinner />;
  if (!customer) return <Alert variant="error">Customer not found.</Alert>;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/app/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Customers
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportStatement}>
            <Download className="h-3.5 w-3.5" /> Export Statement CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print Statement
          </Button>
        </div>
      </div>

      <Card className="print-container">
        <CardBody className="space-y-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {customer.company_name || customer.name}
              </h1>
              {customer.company_name ? (
                <p className="text-sm text-slate-600">Contact: {customer.name}</p>
              ) : null}
              <p className="mt-1 text-xs text-slate-500">
                {[customer.email, customer.phone, customer.address, customer.city, customer.country]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
              {customer.tax_id ? (
                <p className="mt-1 text-xs text-slate-500">Tax ID / TIN: {customer.tax_id}</p>
              ) : null}
            </div>
            <div className="grid grid-cols-3 gap-4 rounded-lg bg-slate-50 p-3 text-right">
              <div>
                <p className="text-[11px] text-slate-500">Total Invoiced</p>
                <p className="text-sm font-bold tabular-nums text-slate-900">
                  {formatMoney(summary.invoiced, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Total Paid</p>
                <p className="text-sm font-bold tabular-nums text-emerald-700">
                  {formatMoney(summary.paid, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Balance Due</p>
                <p className="text-sm font-bold tabular-nums text-red-700">
                  {formatMoney(summary.balance, currency)}
                </p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Invoices ({customerInvoices.length})</h2>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Invoice #</th>
                    <th className="px-3 py-2">Issue Date</th>
                    <th className="px-3 py-2">Due Date</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-3 py-2 font-medium text-navy-900">
                        <Link to={`/app/invoices/${inv.id}`} className="hover:underline">
                          {inv.invoice_number}
                        </Link>
                      </td>
                      <td className="px-3 py-2">{formatDate(inv.issue_date)}</td>
                      <td className="px-3 py-2">{formatDate(inv.due_date)}</td>
                      <td className="px-3 py-2">
                        <Badge variant={statusBadgeVariant(inv.status)}>
                          {formatStatusLabel(inv.status)}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(inv.total_amount, inv.currency)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatMoney(inv.balance_due, inv.currency)}
                      </td>
                    </tr>
                  ))}
                  {customerInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                        No invoices for this customer yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader title={`Payments (${customerPayments.length})`} />
              <CardBody className="space-y-2">
                {customerPayments.length === 0 ? (
                  <p className="text-xs text-slate-500">No payments recorded.</p>
                ) : (
                  customerPayments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-slate-800">{formatDate(p.payment_date)}</p>
                        <p className="text-slate-500">{p.payment_method.replace(/_/g, ' ')}</p>
                      </div>
                      <span className="font-semibold tabular-nums text-emerald-700">
                        {formatMoney(p.amount, p.currency)}
                      </span>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title={`Quotations (${customerQuotations.length})`} />
              <CardBody className="space-y-2">
                {customerQuotations.length === 0 ? (
                  <p className="text-xs text-slate-500">No quotations issued.</p>
                ) : (
                  customerQuotations.map((q) => (
                    <div key={q.id} className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-slate-800">{q.quotation_number}</p>
                        <p className="text-slate-500">Expires {formatDate(q.expiry_date)}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant={statusBadgeVariant(q.status)}>{formatStatusLabel(q.status)}</Badge>
                        <p className="mt-0.5 font-semibold tabular-nums">
                          {formatMoney(q.total_amount, q.currency)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
