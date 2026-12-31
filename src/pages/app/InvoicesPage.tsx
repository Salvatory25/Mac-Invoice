import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, Plus, Search, Eye } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listInvoices } from '@/services/documentService';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/utils';
import type { InvoiceStatus } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';

const STATUS_TABS: Array<{ value: 'all' | InvoiceStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function InvoicesPage() {
  const { activeBusiness, can } = useAuth();
  const businessId = activeBusiness?.id ?? '';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', businessId],
    queryFn: () => listInvoices(businessId),
    enabled: Boolean(businessId),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const custName = inv.customer?.company_name || inv.customer?.name || inv.customer_snapshot?.name || '';
      return (
        inv.invoice_number.toLowerCase().includes(q) || custName.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Create, issue, track payments, and download professional PDF invoices."
        actions={
          can('invoices.create') ? (
            <Link to="/app/invoices/new">
              <Button>
                <Plus className="h-4 w-4" /> Create Invoice
              </Button>
            </Link>
          ) : null
        }
      />

      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or customer..."
              className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.value
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {isLoading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No invoices found"
          description="Create your first invoice to start billing customers and tracking collections."
          action={
            can('invoices.create') ? (
              <Link to="/app/invoices/new">
                <Button>
                  <Plus className="h-4 w-4" /> Create Invoice
                </Button>
              </Link>
            ) : null
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Issue / Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">
                      <Link to={`/app/invoices/${inv.id}`} className="hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {inv.customer?.company_name || inv.customer?.name || inv.customer_snapshot?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>Issued: {formatDate(inv.issue_date)}</div>
                      <div className="text-slate-400">Due: {formatDate(inv.due_date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(inv.status)}>
                        {formatStatusLabel(inv.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-slate-900">
                      {formatMoney(inv.total_amount, inv.currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-slate-900">
                      {formatMoney(inv.balance_due, inv.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/app/invoices/${inv.id}`}
                        className="inline-flex rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                        title="Open invoice"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
