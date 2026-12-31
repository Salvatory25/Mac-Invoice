import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wallet, Plus, Trash2, Edit2, Tag } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  createExpenseCategory,
  deleteExpense,
  listExpenseCategories,
  listExpenses,
  saveExpense,
} from '@/services/financeService';
import { formatMoney, roundMoney, SUPPORTED_CURRENCIES, toDecimal } from '@/lib/money';
import { formatDate, getPaymentMethodLabel, todayISO } from '@/lib/utils';
import type { Expense, PaymentMethod } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

export function ExpensesPage() {
  const qc = useQueryClient();
  const { user, activeBusiness, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';
  const defaultCurrency = activeBusiness?.default_currency ?? 'TZS';

  const [open, setOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editing, setEditing] = useState<Expense | null>(null);
  const [monthFilter, setMonthFilter] = useState(() => new Date().toISOString().slice(0, 7));

  const [form, setForm] = useState({
    category_id: '',
    supplier_name: '',
    description: '',
    amount: '',
    currency: defaultCurrency,
    expense_date: todayISO(),
    payment_method: 'mobile_money' as PaymentMethod,
    reference_number: '',
    notes: '',
  });

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['expenses', businessId],
    queryFn: () => listExpenses(businessId),
    enabled: Boolean(businessId),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['expense_categories', businessId],
    queryFn: () => listExpenseCategories(businessId),
    enabled: Boolean(businessId),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      saveExpense(
        businessId,
        {
          category_id: form.category_id || null,
          supplier_name: form.supplier_name.trim() || null,
          description: form.description.trim(),
          amount: Number(form.amount),
          currency: form.currency,
          expense_date: form.expense_date,
          payment_method: form.payment_method,
          reference_number: form.reference_number.trim() || null,
          notes: form.notes.trim() || null,
          recorded_by: user?.id ?? null,
        },
        editing?.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expenses', businessId] });
      setOpen(false);
      setEditing(null);
      toast({ variant: 'success', title: editing ? 'Expense updated' : 'Expense recorded' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteExpense(businessId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expenses', businessId] });
      toast({ variant: 'info', title: 'Expense deleted' });
    },
  });

  const catMut = useMutation({
    mutationFn: () => createExpenseCategory(businessId, newCatName),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expense_categories', businessId] });
      setNewCatName('');
      setCatOpen(false);
      toast({ variant: 'success', title: 'Expense category added' });
    },
  });

  const filtered = useMemo(() => {
    if (!monthFilter) return expenses;
    return expenses.filter((e) => e.expense_date.startsWith(monthFilter));
  }, [expenses, monthFilter]);

  const totalForMonth = useMemo(
    () =>
      roundMoney(
        filtered
          .filter((e) => e.currency === defaultCurrency)
          .reduce((acc, e) => acc.plus(toDecimal(e.amount)), toDecimal(0))
      ),
    [filtered, defaultCurrency]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      category_id: categories[0]?.id ?? '',
      supplier_name: '',
      description: '',
      amount: '',
      currency: defaultCurrency,
      expense_date: todayISO(),
      payment_method: 'mobile_money',
      reference_number: '',
      notes: '',
    });
    setOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setForm({
      category_id: e.category_id ?? '',
      supplier_name: e.supplier_name ?? '',
      description: e.description,
      amount: String(e.amount),
      currency: e.currency,
      expense_date: e.expense_date,
      payment_method: e.payment_method,
      reference_number: e.reference_number ?? '',
      notes: e.notes ?? '',
    });
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operating Expenses"
        description="Track supplier bills, office costs, and operating outflows separately from customer invoice payments."
        actions={
          can('expenses.manage') ? (
            <>
              <Button variant="outline" onClick={() => setCatOpen(true)}>
                <Tag className="h-4 w-4" /> New Category
              </Button>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Record Expense
              </Button>
            </>
          ) : null
        }
      />

      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Filter Month:</label>
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            {monthFilter ? (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="text-xs text-blue-600 hover:underline"
              >
                Show all
              </button>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-500">Total Operating Expenses ({defaultCurrency})</p>
            <p className="text-lg font-bold tabular-nums text-slate-900">
              {formatMoney(totalForMonth, defaultCurrency)}
            </p>
          </div>
        </CardBody>
      </Card>

      {isLoading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No expenses recorded for this period"
          description="Record operating expenses to track your true net operating cash result."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Description / Supplier</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(e.expense_date)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{e.description}</p>
                      {e.supplier_name ? (
                        <p className="text-xs text-slate-500">Supplier: {e.supplier_name}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {e.category?.name || 'Uncategorized'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {getPaymentMethodLabel(e.payment_method)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-slate-900">
                      {formatMoney(e.amount, e.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {can('expenses.manage') ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(e)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMut.mutate(e.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Expense' : 'Record Expense'} size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Description"
              required
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="e.g. Monthly Fiber Internet"
            />
            <Input
              label="Supplier / Vendor"
              value={form.supplier_name}
              onChange={(e) => setForm((f) => ({ ...f, supplier_name: e.target.value }))}
              placeholder="e.g. Vodacom Business"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            />
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              options={Object.values(SUPPORTED_CURRENCIES).map((c) => ({ value: c.code, label: c.code }))}
            />
            <Input
              label="Expense Date"
              type="date"
              required
              value={form.expense_date}
              onChange={(e) => setForm((f) => ({ ...f, expense_date: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Category"
              value={form.category_id}
              onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              placeholder="Uncategorized"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
            <Select
              label="Payment Method"
              value={form.payment_method}
              onChange={(e) => setForm((f) => ({ ...f, payment_method: e.target.value as PaymentMethod }))}
              options={[
                { value: 'mobile_money', label: 'Mobile Money' },
                { value: 'bank_transfer', label: 'Bank Transfer' },
                { value: 'cash', label: 'Cash' },
                { value: 'card', label: 'Card' },
                { value: 'cheque', label: 'Cheque' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <Input
              label="Reference #"
              value={form.reference_number}
              onChange={(e) => setForm((f) => ({ ...f, reference_number: e.target.value }))}
            />
          </div>
          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saveMut.isPending}>Save Expense</Button>
          </div>
        </form>
      </Modal>

      <Modal open={catOpen} onClose={() => setCatOpen(false)} title="New Expense Category" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            catMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Category Name"
            required
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="e.g. Cloud Hosting"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCatOpen(false)}>Cancel</Button>
            <Button type="submit" loading={catMut.isPending}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
