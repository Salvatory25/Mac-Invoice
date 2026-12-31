import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Plus, Search, Edit2, Tag } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  createProductCategory,
  listProductCategories,
  listProducts,
  saveProduct,
} from '@/services/coreService';
import { formatMoney, SUPPORTED_CURRENCIES } from '@/lib/money';
import type { Product } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';

export function ProductsPage() {
  const { activeBusiness, businessSettings, can } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const businessId = activeBusiness?.id ?? '';

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);

  const [form, setForm] = useState({
    item_type: 'service' as 'product' | 'service',
    name: '',
    sku: '',
    category_id: '',
    description: '',
    unit: 'unit',
    unit_price: '0',
    currency: activeBusiness?.default_currency ?? 'TZS',
    tax_rate: String(businessSettings?.default_tax_rate ?? 18),
    is_taxable: true,
    is_active: true,
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products', businessId],
    queryFn: () => listProducts(businessId, true),
    enabled: Boolean(businessId),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['product_categories', businessId],
    queryFn: () => listProductCategories(businessId),
    enabled: Boolean(businessId),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      saveProduct(
        businessId,
        {
          item_type: form.item_type,
          name: form.name.trim(),
          sku: form.sku.trim() || null,
          category_id: form.category_id || null,
          description: form.description.trim() || null,
          unit: form.unit.trim() || 'unit',
          unit_price: Number(form.unit_price) || 0,
          currency: form.currency,
          tax_rate: form.is_taxable ? Number(form.tax_rate) || 0 : 0,
          is_taxable: form.is_taxable,
          is_active: form.is_active,
        },
        editing?.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', businessId] });
      setModalOpen(false);
      setEditing(null);
      toast({ variant: 'success', title: editing ? 'Item updated' : 'Item added to catalogue' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const catMutation = useMutation({
    mutationFn: () => createProductCategory(businessId, newCategoryName),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['product_categories', businessId] });
      setNewCategoryName('');
      setCatModalOpen(false);
      toast({ variant: 'success', title: 'Category created' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      item_type: 'service',
      name: '',
      sku: '',
      category_id: '',
      description: '',
      unit: 'unit',
      unit_price: '',
      currency: activeBusiness?.default_currency ?? 'TZS',
      tax_rate: String(businessSettings?.default_tax_rate ?? 18),
      is_taxable: false,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      item_type: p.item_type,
      name: p.name,
      sku: p.sku ?? '',
      category_id: p.category_id ?? '',
      description: p.description ?? '',
      unit: p.unit,
      unit_price: String(p.unit_price),
      currency: p.currency,
      tax_rate: String(p.tax_rate),
      is_taxable: p.is_taxable,
      is_active: p.is_active,
    });
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? '').toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)
    );
  }, [products, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products & Services"
        description="Maintain reusable catalogue items for fast invoicing. You can also enter custom line items on any document."
        actions={
          can('products.manage') ? (
            <>
              <Button variant="outline" onClick={() => setCatModalOpen(true)}>
                <Tag className="h-4 w-4" /> New Category
              </Button>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Add Item
              </Button>
            </>
          ) : null
        }
      />

      <Card className="p-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, services, or SKU..."
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-700 focus:outline-none"
          />
        </div>
      </Card>

      {isLoading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No catalogue items yet"
          description="Add your frequently billed services or products to speed up creating quotations and invoices."
          action={
            can('products.manage') ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Add Product or Service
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
                  <th className="px-4 py-3">Item</th>
                  <th className="px-4 py-3">Type / Category</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Tax</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      {p.description ? (
                        <p className="line-clamp-1 text-xs text-slate-500">{p.description}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="capitalize">{p.item_type}</span>
                      {p.category?.name ? ` • ${p.category.name}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.sku || '—'}</td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                      {formatMoney(p.unit_price, p.currency)} / {p.unit}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-600">
                      {p.is_taxable ? `${p.tax_rate}%` : 'Exempt'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={p.is_active ? 'success' : 'neutral'}>
                        {p.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {can('products.manage') ? (
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                          title="Edit item"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product / Service' : 'Add Product / Service'}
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
              label="Type"
              value={form.item_type}
              onChange={(e) =>
                setForm((f) => ({ ...f, item_type: e.target.value as 'product' | 'service' }))
              }
              options={[
                { value: 'service', label: 'Service' },
                { value: 'product', label: 'Product' },
              ]}
            />
            <Select
              label="Category"
              value={form.category_id}
              onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              placeholder="Uncategorized"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Monthly Website Retainer"
            />
            <Input
              label="SKU / Reference Code"
              value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              placeholder="e.g. SRV-WEB-01"
            />
          </div>
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Selling Price"
              type="number"
              step="0.01"
              min="0"
              required
              value={form.unit_price}
              onChange={(e) => setForm((f) => ({ ...f, unit_price: e.target.value }))}
            />
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              options={Object.values(SUPPORTED_CURRENCIES).map((c) => ({
                value: c.code,
                label: c.code,
              }))}
            />
            <Input
              label="Unit"
              value={form.unit}
              onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
              placeholder="unit / hr / day / kg"
            />
          </div>
          <div className="grid items-end gap-4 sm:grid-cols-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_taxable}
                onChange={(e) => setForm((f) => ({ ...f, is_taxable: e.target.checked }))}
              />
              Taxable item
            </label>
            <Input
              label="Tax Rate (%)"
              type="number"
              step="0.01"
              min="0"
              max="100"
              disabled={!form.is_taxable}
              value={form.tax_rate}
              onChange={(e) => setForm((f) => ({ ...f, tax_rate: e.target.value }))}
            />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              Active in catalogue
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Save Changes' : 'Add Item'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Create Category" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            catMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Category Name"
            required
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g. Consulting Services"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={catMutation.isPending}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
