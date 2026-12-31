import { Plus, Trash2 } from 'lucide-react';
import { calculateLineItem, formatMoney } from '@/lib/money';
import type { DocumentLineItem, Product } from '@/types/database';
import { Button } from '@/components/ui/Button';

export type EditableLineItem = Pick<
  DocumentLineItem,
  'product_id' | 'description' | 'quantity' | 'unit' | 'unit_price' | 'discount_type' | 'discount_value' | 'tax_rate'
>;

interface LineItemsEditorProps {
  items: EditableLineItem[];
  products: Product[];
  currency: string;
  defaultTaxRate: number;
  onChange: (items: EditableLineItem[]) => void;
}

export function LineItemsEditor({
  items,
  products,
  currency,
  defaultTaxRate,
  onChange,
}: LineItemsEditorProps) {
  const addRow = () => {
    onChange([
      ...items,
      {
        product_id: null,
        description: '',
        quantity: 1,
        unit: 'unit',
        unit_price: 0,
        discount_type: 'none',
        discount_value: 0,
        tax_rate: defaultTaxRate,
      },
    ]);
  };

  const removeRow = (index: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, patch: Partial<EditableLineItem>) => {
    onChange(items.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleSelectProduct = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) {
      updateRow(index, { product_id: null });
      return;
    }
    updateRow(index, {
      product_id: product.id,
      description: product.description ? `${product.name} — ${product.description}` : product.name,
      unit: product.unit,
      unit_price: Number(product.unit_price),
      tax_rate: product.is_taxable ? Number(product.tax_rate) : 0,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Line Items</h3>
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus className="h-3.5 w-3.5" /> Add Line Item
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-3 py-2.5 w-44">Catalogue (Optional)</th>
              <th className="px-3 py-2.5">Description</th>
              <th className="px-3 py-2.5 w-20 text-right">Qty</th>
              <th className="px-3 py-2.5 w-28 text-right">Unit Price</th>
              <th className="px-3 py-2.5 w-24 text-right">Disc. %</th>
              <th className="px-3 py-2.5 w-20 text-right">Tax %</th>
              <th className="px-3 py-2.5 w-28 text-right">Total</th>
              <th className="px-2 py-2.5 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {items.map((row, idx) => {
              const calc = calculateLineItem(row);
              return (
                <tr key={idx}>
                  <td className="p-2">
                    <select
                      value={row.product_id ?? ''}
                      onChange={(e) => handleSelectProduct(idx, e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">Custom item...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      required
                      value={row.description}
                      onChange={(e) => updateRow(idx, { description: e.target.value })}
                      placeholder="Item or service description"
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={row.quantity}
                      onChange={(e) => updateRow(idx, { quantity: Number(e.target.value) || 0 })}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-xs tabular-nums"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={row.unit_price}
                      onChange={(e) => updateRow(idx, { unit_price: Number(e.target.value) || 0 })}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-xs tabular-nums"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={row.discount_type === 'percent' ? row.discount_value : 0}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        updateRow(idx, {
                          discount_type: val > 0 ? 'percent' : 'none',
                          discount_value: val,
                        });
                      }}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-xs tabular-nums"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={row.tax_rate}
                      onChange={(e) => updateRow(idx, { tax_rate: Number(e.target.value) || 0 })}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-xs tabular-nums"
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                    {formatMoney(calc.line_total, currency)}
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => removeRow(idx)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
