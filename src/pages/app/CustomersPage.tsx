import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Users, Archive, Edit2, Eye } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { archiveCustomer, listCustomers, saveCustomer } from '@/services/coreService';
import { listInvoices } from '@/services/documentService';
import { formatMoney, roundMoney, toDecimal } from '@/lib/money';
import type { Customer } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';

export function CustomersPage() {
  const { activeBusiness, can } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const businessId = activeBusiness?.id ?? '';
  const currency = activeBusiness?.default_currency ?? 'TZS';

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'business' | 'individual'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  const [form, setForm] = useState({
    customer_type: 'business' as 'business' | 'individual',
    name: '',
    company_name: '',
    email: '',
    phone: '',
    address: '',
    city: 'Dar es Salaam',
    country: 'Tanzania',
    tax_id: '',
    notes: '',
  });

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', businessId, showArchived],
    queryFn: () => listCustomers(businessId, showArchived),
    enabled: Boolean(businessId),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices', businessId],
    queryFn: () => listInvoices(businessId),
    enabled: Boolean(businessId),
  });

  const balancesByCustomer = useMemo(() => {
    const map = new Map<string, { invoiced: number; paid: number; balance: number }>();
    for (const inv of invoices) {
      if (inv.status === 'cancelled' || inv.status === 'draft') continue;
      const cur = map.get(inv.customer_id) ?? { invoiced: 0, paid: 0, balance: 0 };
      cur.invoiced = roundMoney(toDecimal(cur.invoiced).plus(toDecimal(inv.total_amount)));
      cur.paid = roundMoney(toDecimal(cur.paid).plus(toDecimal(inv.amount_paid)));
      cur.balance = roundMoney(toDecimal(cur.balance).plus(toDecimal(inv.balance_due)));
      map.set(inv.customer_id, cur);
    }
    return map;
  }, [invoices]);

  const saveMutation = useMutation({
    mutationFn: () =>
      saveCustomer(
        businessId,
        {
          customer_type: form.customer_type,
          name: form.name.trim(),
          company_name: form.company_name.trim() || null,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          country: form.country.trim() || 'Tanzania',
          tax_id: form.tax_id.trim() || null,
          notes: form.notes.trim() || null,
        },
        editing?.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers', businessId] });
      setModalOpen(false);
      setEditing(null);
      toast({
        variant: 'success',
        title: editing ? 'Customer updated' : 'Customer created',
      });
    },
    onError: (err: Error) => {
      toast({ variant: 'error', title: 'Could not save customer', message: err.message });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      archiveCustomer(businessId, id, archived),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers', businessId] });
      toast({ variant: 'info', title: 'Customer status updated' });
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      customer_type: 'business',
      name: '',
      company_name: '',
      email: '',
      phone: '',
      address: '',
      city: 'Dar es Salaam',
      country: activeBusiness?.country || 'Tanzania',
      tax_id: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      customer_type: c.customer_type,
      name: c.name,
      company_name: c.company_name ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      address: c.address ?? '',
      city: c.city ?? '',
      country: c.country,
      tax_id: c.tax_id ?? '',
      notes: c.notes ?? '',
    });
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return customers.filter((c) => {
      if (typeFilter !== 'all' && c.customer_type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company_name ?? '').toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.phone ?? '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, typeFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage individual and business clients, track balances, and generate customer statements."
        actions={
          can('customers.manage') ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Customer
            </Button>
          ) : null
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, company, email, phone..."
              className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-700 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'business' | 'individual')}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">All Types</option>
              <option value="business">Business</option>
              <option value="individual">Individual</option>
            </select>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-slate-300"
              />
              Show archived
            </label>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No customers found"
          description="Add your first customer to start issuing professional quotations, proformas, and invoices."
          action={
            can('customers.manage') ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Add Customer
              </Button>
            ) : null
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Total Invoiced</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const bal = balancesByCustomer.get(c.id) ?? { invoiced: 0, paid: 0, balance: 0 };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <Link
                          to={`/app/customers/${c.id}`}
                          className="font-semibold text-navy-900 hover:underline"
                        >
                          {c.company_name || c.name}
                        </Link>
                        {c.company_name ? (
                          <p className="text-xs text-slate-500">{c.name}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{c.email || '—'}</div>
                        <div className="text-slate-400">{c.phone || ''}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={c.is_archived ? 'warning' : 'neutral'}>
                          {c.is_archived ? 'Archived' : c.customer_type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-medium tabular-nums text-slate-800">
                        {formatMoney(bal.invoiced, currency)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-slate-900">
                        {formatMoney(bal.balance, currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/app/customers/${c.id}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                            title="View profile & statement"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          {can('customers.manage') ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                                title="Edit customer"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  archiveMutation.mutate({ id: c.id, archived: !c.is_archived })
                                }
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                                title={c.is_archived ? 'Restore customer' : 'Archive customer'}
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Customer' : 'New Customer'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Customer Type"
              value={form.customer_type}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  customer_type: e.target.value as 'business' | 'individual',
                }))
              }
              options={[
                { value: 'business', label: 'Business / Organization' },
                { value: 'individual', label: 'Individual' },
              ]}
            />
            <Input
              label="Contact / Customer Name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. John Mwakalinga"
            />
          </div>
          {form.customer_type === 'business' ? (
            <Input
              label="Company / Business Name"
              value={form.company_name}
              onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))}
              placeholder="e.g. Serengeti Logistics Ltd"
            />
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="accounts@client.co.tz"
            />
            <Input
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+255 7XX XXX XXX"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="City"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
            <Input
              label="Country"
              value={form.country}
              onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
            />
            <Input
              label="Tax ID / TIN (Optional)"
              value={form.tax_id}
              onChange={(e) => setForm((f) => ({ ...f, tax_id: e.target.value }))}
            />
          </div>
          <Input
            label="Street Address"
            value={form.address}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          />
          <Textarea
            label="Internal Notes"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Payment preferences, account manager notes..."
          />
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Save Changes' : 'Create Customer'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
