import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Save, Send } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listCustomers, listProducts } from '@/services/coreService';
import { createInvoice, getInvoiceDetail, updateDraftInvoice } from '@/services/documentService';
import { calculateDocumentTotals, formatMoney, SUPPORTED_CURRENCIES } from '@/lib/money';
import { addDaysISO, todayISO } from '@/lib/utils';
import type { TemplateStyle } from '@/types/database';
import { LineItemsEditor, type EditableLineItem } from '@/components/documents/LineItemsEditor';
import { Card, CardBody } from '@/components/ui/Card';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Button } from '@/components/ui/Button';
import { Alert, LoadingSpinner, PageHeader } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

export function InvoiceEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, activeBusiness, businessSettings } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [customerId, setCustomerId] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(() =>
    addDaysISO(todayISO(), businessSettings?.default_payment_terms_days ?? 14)
  );
  const [currency, setCurrency] = useState(activeBusiness?.default_currency ?? 'TZS');
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'fixed'>('none');
  const [discountValue, setDiscountValue] = useState(0);
  const [templateStyle, setTemplateStyle] = useState<TemplateStyle>(
    businessSettings?.default_template_style ?? 'classic_navy'
  );
  const [paymentInstructions, setPaymentInstructions] = useState(
    businessSettings?.default_payment_instructions ?? ''
  );
  const [terms, setTerms] = useState(businessSettings?.default_terms_and_conditions ?? '');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<EditableLineItem[]>([
    {
      product_id: null,
      description: '',
      quantity: 1,
      unit: 'unit',
      unit_price: 0,
      discount_type: 'none',
      discount_value: 0,
      tax_rate: businessSettings?.default_tax_rate ?? 0,
    },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const { data: customers = [] } = useQuery({
    queryKey: ['customers', businessId],
    queryFn: () => listCustomers(businessId),
    enabled: Boolean(businessId),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products', businessId],
    queryFn: () => listProducts(businessId),
    enabled: Boolean(businessId),
  });

  const { data: existingInvoice, isLoading: loadingExisting } = useQuery({
    queryKey: ['invoice', businessId, id],
    queryFn: () => getInvoiceDetail(businessId, id!),
    enabled: Boolean(businessId && id),
  });

  useEffect(() => {
    if (!existingInvoice) return;
    setCustomerId(existingInvoice.customer_id);
    setIssueDate(existingInvoice.issue_date);
    setDueDate(existingInvoice.due_date);
    setCurrency(existingInvoice.currency);
    setDiscountType(existingInvoice.discount_type);
    setDiscountValue(Number(existingInvoice.discount_value));
    setTemplateStyle(existingInvoice.template_style);
    setPaymentInstructions(existingInvoice.payment_instructions ?? '');
    setTerms(existingInvoice.terms ?? '');
    setNotes(existingInvoice.notes ?? '');
    if (existingInvoice.items && existingInvoice.items.length > 0) {
      setItems(
        existingInvoice.items.map((it) => ({
          product_id: it.product_id ?? null,
          description: it.description,
          quantity: Number(it.quantity),
          unit: it.unit,
          unit_price: Number(it.unit_price),
          discount_type: it.discount_type,
          discount_value: Number(it.discount_value),
          tax_rate: Number(it.tax_rate),
        }))
      );
    }
  }, [existingInvoice]);

  const totals = useMemo(
    () => calculateDocumentTotals(items, discountType, discountValue),
    [items, discountType, discountValue]
  );

  const handleSubmit = async (issueImmediately: boolean) => {
    if (!activeBusiness || !user) return;
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) {
      toast({ variant: 'error', title: 'Select a customer first' });
      return;
    }
    if (items.some((it) => !it.description.trim())) {
      toast({ variant: 'error', title: 'Every line item needs a description' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer,
        business: activeBusiness,
        settings: businessSettings,
        issue_date: issueDate,
        due_date: dueDate,
        currency,
        discount_type: discountType,
        discount_value: discountValue,
        notes,
        terms,
        payment_instructions: paymentInstructions,
        template_style: templateStyle,
        issueImmediately,
        items,
      };

      const saved = isEdit && id
        ? await updateDraftInvoice(id, payload)
        : await createInvoice(payload, user.id);

      toast({
        variant: 'success',
        title: issueImmediately ? 'Invoice issued' : 'Draft invoice saved',
      });
      navigate(`/app/invoices/${saved.id}`);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not save invoice',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (isEdit && loadingExisting) return <LoadingSpinner />;
  if (isEdit && existingInvoice && existingInvoice.status !== 'draft') {
    return (
      <Alert variant="warning" title="Issued invoices are immutable">
        Only draft invoices can be edited directly. To adjust an issued invoice, issue a Credit Note
        to preserve the financial audit trail.
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/app/invoices"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Invoices
      </Link>

      <PageHeader
        title={isEdit ? `Edit Draft ${existingInvoice?.invoice_number ?? ''}` : 'Create New Invoice'}
        description="Calculations use exact decimal arithmetic. Issued invoices preserve immutable customer and business snapshots."
      />

      {customers.length === 0 ? (
        <Alert variant="warning" title="Add a customer first">
          You need at least one customer before creating an invoice.{' '}
          <Link to="/app/customers" className="font-semibold underline">
            Go to Customers
          </Link>
        </Alert>
      ) : null}

      <Card>
        <CardBody className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Customer"
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              placeholder="Select customer..."
              options={customers.map((c) => ({
                value: c.id,
                label: c.company_name ? `${c.company_name} (${c.name})` : c.name,
              }))}
            />
            <Input
              label="Issue Date"
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
            />
            <Input
              label="Due Date"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
            <Select
              label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              options={Object.values(SUPPORTED_CURRENCIES).map((c) => ({
                value: c.code,
                label: `${c.code} — ${c.name}`,
              }))}
            />
          </div>

          <LineItemsEditor
            items={items}
            products={products}
            currency={currency}
            defaultTaxRate={businessSettings?.default_tax_rate ?? 0}
            onChange={setItems}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Select
                  label="Document Discount"
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as 'none' | 'percent' | 'fixed')
                  }
                  options={[
                    { value: 'none', label: 'None' },
                    { value: 'percent', label: 'Percent (%)' },
                    { value: 'fixed', label: `Fixed (${currency})` },
                  ]}
                />
                <Input
                  label="Discount Value"
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={discountType === 'none'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                />
                <Select
                  label="PDF Template"
                  value={templateStyle}
                  onChange={(e) => setTemplateStyle(e.target.value as TemplateStyle)}
                  options={[
                    { value: 'classic_navy', label: 'Classic Navy' },
                    { value: 'modern_minimal', label: 'Modern Minimal' },
                    { value: 'executive_slate', label: 'Executive Slate' },
                  ]}
                />
              </div>

              <Textarea
                label="Payment Instructions"
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                placeholder="Bank details, M-Pesa Lipa Namba, Airtel Money..."
              />
              <Textarea
                label="Notes to Customer"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <Textarea
                label="Terms & Conditions"
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
              />
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-5">
              <div className="space-y-2.5 text-sm">
                <h4 className="font-semibold text-slate-900">Summary</h4>
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatMoney(totals.subtotal, currency)}</span>
                </div>
                {totals.discount_total > 0 ? (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="tabular-nums text-red-600">
                      -{formatMoney(totals.discount_total, currency)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between text-slate-600">
                  <span>Tax</span>
                  <span className="tabular-nums">{formatMoney(totals.tax_total, currency)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-navy-900">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatMoney(totals.total_amount, currency)}</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  loading={submitting}
                  onClick={() => handleSubmit(false)}
                >
                  <Save className="h-4 w-4" /> Save as Draft
                </Button>
                <Button
                  type="button"
                  loading={submitting}
                  onClick={() => handleSubmit(true)}
                >
                  <Send className="h-4 w-4" /> Issue Invoice
                </Button>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
