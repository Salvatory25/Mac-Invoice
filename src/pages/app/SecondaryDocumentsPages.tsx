import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileClock,
  Receipt as ReceiptIcon,
  FileMinus2,
  Truck,
  Plus,
  Download,
  ArrowRightLeft,
  Printer,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listCustomers, listProducts } from '@/services/coreService';
import {
  convertProformaToInvoice,
  createAndApplyCreditNote,
  createDeliveryNote,
  createProforma,
  listCreditNotes,
  listDeliveryNotes,
  listInvoices,
  listProformas,
  listReceipts,
  updateDeliveryNoteStatus,
} from '@/services/documentService';
import {
  downloadCreditNotePdf,
  downloadDeliveryNotePdf,
  downloadProformaPdf,
  downloadReceiptPdf,
  exportElementToPdf,
} from '@/lib/pdf/documentPdf';
import { DocumentPreview } from '@/components/documents/DocumentPreview';
import { calculateDocumentTotals, formatMoney, SUPPORTED_CURRENCIES } from '@/lib/money';
import { addDaysISO, formatDate, getPaymentMethodLabel, todayISO } from '@/lib/utils';
import { LineItemsEditor, type EditableLineItem } from '@/components/documents/LineItemsEditor';
import { TemplateAndLogoPicker } from '@/components/documents/TemplateAndLogoPicker';
import { normalizeTemplateStyle } from '@/lib/templates';
import type { ProformaInvoice, TemplateStyle } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

// ============================================================================
// PROFORMA INVOICES PAGE
// ============================================================================
export function ProformaPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, activeBusiness, businessSettings, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [open, setOpen] = useState(false);
  const [previewProforma, setPreviewProforma] = useState<ProformaInvoice | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const proformaPreviewRef = useRef<HTMLDivElement>(null);
  const [customerId, setCustomerId] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [validUntil, setValidUntil] = useState(addDaysISO(todayISO(), 14));
  const [currency, setCurrency] = useState(activeBusiness?.default_currency ?? 'TZS');
  const [notes, setNotes] = useState('');
  const [templateStyle, setTemplateStyle] = useState<TemplateStyle>(() =>
    normalizeTemplateStyle(businessSettings?.default_template_style)
  );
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

  const { data: proformas = [], isLoading } = useQuery({
    queryKey: ['proformas', businessId],
    queryFn: () => listProformas(businessId),
    enabled: Boolean(businessId),
  });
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

  const createMut = useMutation({
    mutationFn: () => {
      const customer = customers.find((c) => c.id === customerId);
      if (!customer) throw new Error('Select a customer');
      return createProforma(
        {
          customer,
          business: activeBusiness!,
          settings: businessSettings,
          issue_date: issueDate,
          valid_until: validUntil,
          currency,
          discount_type: 'none',
          discount_value: 0,
          notes,
          terms: businessSettings?.default_terms_and_conditions ?? undefined,
          payment_instructions: businessSettings?.default_payment_instructions ?? undefined,
          template_style: templateStyle,
          issueImmediately: true,
          items,
        },
        user!.id
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['proformas', businessId] });
      setOpen(false);
      toast({ variant: 'success', title: 'Proforma invoice created' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const convertMut = useMutation({
    mutationFn: (id: string) => convertProformaToInvoice(businessId, id),
    onSuccess: (inv) => {
      qc.invalidateQueries({ queryKey: ['proformas', businessId] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      toast({ variant: 'success', title: `Converted to invoice ${inv.invoice_number}` });
      navigate(`/app/invoices/${inv.id}`);
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Conversion failed', message: err.message }),
  });

  const totals = calculateDocumentTotals(items);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proforma Invoices"
        description="Preliminary billing documents clearly distinguished from tax invoices, convertible to issued invoices."
        actions={
          can('proformas.manage') ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Create Proforma
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : proformas.length === 0 ? (
        <EmptyState
          icon={<FileClock className="h-5 w-5" />}
          title="No proforma invoices"
          description="Issue proforma invoices when clients require a formal pre-shipment or pre-payment document."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Proforma #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {proformas.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{p.proforma_number}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {p.customer?.company_name || p.customer?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(p.issue_date)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(p.status)}>{formatStatusLabel(p.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                      {formatMoney(p.total_amount, p.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewProforma(p)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                          title="Preview & Download Exact PDF"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {!p.converted_invoice_id && p.status !== 'cancelled' && can('invoices.create') ? (
                          <Button size="sm" variant="outline" onClick={() => convertMut.mutate(p.id)}>
                            <ArrowRightLeft className="h-3.5 w-3.5" /> Convert
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create Proforma Invoice" size="xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-4">
            <Select
              label="Customer"
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              placeholder="Select customer..."
              options={customers.map((c) => ({ value: c.id, label: c.company_name || c.name }))}
            />
            <Input label="Issue Date" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
            <Input label="Valid Until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            <Select
              label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              options={Object.values(SUPPORTED_CURRENCIES).map((c) => ({ value: c.code, label: c.code }))}
            />
          </div>
          <TemplateAndLogoPicker value={templateStyle} onChange={setTemplateStyle} />
          <LineItemsEditor
            items={items}
            products={products}
            currency={currency}
            defaultTaxRate={businessSettings?.default_tax_rate ?? 0}
            onChange={setItems}
          />
          <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-sm font-bold text-navy-900">
              Total: {formatMoney(totals.total_amount, currency)}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={createMut.isPending}>Create Proforma</Button>
            </div>
          </div>
        </form>
      </Modal>
      <Modal
        open={Boolean(previewProforma)}
        onClose={() => setPreviewProforma(null)}
        title={`Proforma Preview — ${previewProforma?.proforma_number ?? ''}`}
        size="xl"
      >
        {previewProforma ? (
          <div className="space-y-4">
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print
              </Button>
              <Button
                size="sm"
                loading={exportingPdf}
                onClick={async () => {
                  setExportingPdf(true);
                  try {
                    if (proformaPreviewRef.current) {
                      await exportElementToPdf(
                        proformaPreviewRef.current,
                        `${previewProforma.proforma_number}.pdf`
                      );
                    } else {
                      await downloadProformaPdf(
                        previewProforma,
                        businessSettings?.default_footer_note
                      );
                    }
                  } finally {
                    setExportingPdf(false);
                  }
                }}
              >
                <Download className="h-3.5 w-3.5" /> Download Exact PDF
              </Button>
            </div>
            <div ref={proformaPreviewRef}>
              <DocumentPreview
                title="Proforma Invoice"
                subtitle="PROFORMA DOCUMENT — NOT A TAX INVOICE"
                docNumber={previewProforma.proforma_number}
                status={previewProforma.status}
                issueDate={previewProforma.issue_date}
                secondaryDateLabel="Valid Until"
                secondaryDate={previewProforma.valid_until}
                currency={previewProforma.currency}
                templateStyle={previewProforma.template_style}
                business={{
                  ...(previewProforma.business_snapshot ?? {
                    name: activeBusiness?.name ?? 'Business',
                  }),
                  logo_url:
                    previewProforma.business_snapshot?.logo_url ?? activeBusiness?.logo_url ?? null,
                }}
                customer={previewProforma.customer_snapshot ?? previewProforma.customer ?? null}
                items={previewProforma.items ?? []}
                subtotal={previewProforma.subtotal}
                discountTotal={previewProforma.discount_total}
                taxTotal={previewProforma.tax_total}
                totalAmount={previewProforma.total_amount}
                paymentInstructions={previewProforma.payment_instructions}
                terms={previewProforma.terms}
                notes={previewProforma.notes}
                footerNote={businessSettings?.default_footer_note}
              />
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

// ============================================================================
// RECEIPTS PAGE
// ============================================================================
export function ReceiptsPage() {
  const { activeBusiness } = useAuth();
  const businessId = activeBusiness?.id ?? '';

  const { data: receipts = [], isLoading } = useQuery({
    queryKey: ['receipts', businessId],
    queryFn: () => listReceipts(businessId),
    enabled: Boolean(businessId),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Receipts"
        description="Official payment receipts generated automatically for confirmed full and partial payments."
      />
      {isLoading ? (
        <LoadingSpinner />
      ) : receipts.length === 0 ? (
        <EmptyState
          icon={<ReceiptIcon className="h-5 w-5" />}
          title="No receipts issued yet"
          description="Receipts are generated automatically whenever a payment is recorded against an invoice."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Payment Date</th>
                  <th className="px-4 py-3">Method &amp; Ref</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{r.receipt_number}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.invoice?.invoice_number || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {r.customer_snapshot?.company_name || r.customer?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(r.payment_date)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{getPaymentMethodLabel(r.payment_method)}</div>
                      {r.payment_reference ? (
                        <div className="font-mono text-[11px] text-slate-400">{r.payment_reference}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-emerald-700">
                      {formatMoney(r.amount, r.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => downloadReceiptPdf(r)}>
                        <Download className="h-3.5 w-3.5" /> PDF
                      </Button>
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

// ============================================================================
// CREDIT NOTES PAGE
// ============================================================================
export function CreditNotesPage() {
  const qc = useQueryClient();
  const { user, activeBusiness, businessSettings, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [open, setOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const { data: creditNotes = [], isLoading } = useQuery({
    queryKey: ['credit_notes', businessId],
    queryFn: () => listCreditNotes(businessId),
    enabled: Boolean(businessId),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices', businessId],
    queryFn: () => listInvoices(businessId),
    enabled: Boolean(businessId),
  });

  const eligibleInvoices = invoices.filter((i) => !['draft', 'cancelled'].includes(i.status));

  const createMut = useMutation({
    mutationFn: () => {
      const invoice = eligibleInvoices.find((i) => i.id === invoiceId);
      if (!invoice) throw new Error('Select an eligible issued invoice');
      return createAndApplyCreditNote({
        business: activeBusiness!,
        settings: businessSettings,
        invoice,
        reason,
        subtotal: Number(amount),
        taxRate: 0,
        userId: user!.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['credit_notes', businessId] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      setOpen(false);
      setReason('');
      setAmount('');
      toast({ variant: 'success', title: 'Credit note issued & applied' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Credit Notes"
        description="Issue auditable adjustments against eligible invoices without altering original issued records."
        actions={
          can('credit_notes.manage') ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Issue Credit Note
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : creditNotes.length === 0 ? (
        <EmptyState
          icon={<FileMinus2 className="h-5 w-5" />}
          title="No credit notes"
          description="Use credit notes for returns, overbilling corrections, or approved client credits."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Credit Note #</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {creditNotes.map((cn) => (
                  <tr key={cn.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{cn.credit_note_number}</td>
                    <td className="px-4 py-3 text-xs">{cn.invoice?.invoice_number || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{cn.reason}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(cn.status)}>{formatStatusLabel(cn.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                      {formatMoney(cn.total_amount, cn.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => downloadCreditNotePdf(cn)}>
                        <Download className="h-3.5 w-3.5" /> PDF
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Issue Credit Note" size="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Original Invoice"
            required
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            placeholder="Select issued invoice..."
            options={eligibleInvoices.map((i) => ({
              value: i.id,
              label: `${i.invoice_number} — ${i.customer?.name || ''} (${formatMoney(i.total_amount, i.currency)})`,
            }))}
          />
          <Input
            label="Credit Amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Textarea
            label="Reason"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Issue &amp; Apply</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ============================================================================
// DELIVERY NOTES PAGE
// ============================================================================
export function DeliveryNotesPage() {
  const qc = useQueryClient();
  const { user, activeBusiness, businessSettings, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(todayISO());
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemUnit, setItemUnit] = useState('pcs');

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['delivery_notes', businessId],
    queryFn: () => listDeliveryNotes(businessId),
    enabled: Boolean(businessId),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ['customers', businessId],
    queryFn: () => listCustomers(businessId),
    enabled: Boolean(businessId),
  });

  const createMut = useMutation({
    mutationFn: () => {
      const customer = customers.find((c) => c.id === customerId);
      if (!customer) throw new Error('Select a customer');
      return createDeliveryNote({
        business: activeBusiness!,
        settings: businessSettings,
        customer,
        delivery_date: deliveryDate,
        delivery_address: deliveryAddress,
        recipient_name: recipientName,
        items: [{ description: itemDesc, quantity: Number(itemQty) || 1, unit: itemUnit }],
        userId: user!.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['delivery_notes', businessId] });
      setOpen(false);
      setItemDesc('');
      toast({ variant: 'success', title: 'Delivery note created' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'dispatched' | 'delivered' }) =>
      updateDeliveryNoteStatus(businessId, id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['delivery_notes', businessId] });
      toast({ variant: 'success', title: 'Delivery status updated' });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delivery Notes"
        description="Track dispatched goods and generate printable delivery confirmation notes with signature blocks."
        actions={
          can('delivery_notes.manage') ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Create Delivery Note
            </Button>
          ) : null
        }
      />
      {isLoading ? (
        <LoadingSpinner />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title="No delivery notes yet"
          description="Create delivery notes to accompany physical deliveries and collect recipient signatures."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Delivery Note #</th>
                  <th className="px-4 py-3">Customer / Recipient</th>
                  <th className="px-4 py-3">Delivery Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notes.map((dn) => (
                  <tr key={dn.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{dn.delivery_note_number}</td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-slate-800">{dn.recipient_name || dn.customer?.name}</div>
                      <div className="text-slate-500">{dn.delivery_address || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{formatDate(dn.delivery_date)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(dn.status)}>{formatStatusLabel(dn.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {dn.status === 'pending' && can('delivery_notes.manage') ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => statusMut.mutate({ id: dn.id, status: 'delivered' })}
                          >
                            Mark Delivered
                          </Button>
                        ) : null}
                        <Button size="sm" variant="outline" onClick={() => downloadDeliveryNotePdf(dn)}>
                          <Download className="h-3.5 w-3.5" /> PDF
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create Delivery Note" size="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Customer"
            required
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder="Select customer..."
            options={customers.map((c) => ({ value: c.id, label: c.company_name || c.name }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Delivery Date" type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
            <Input label="Recipient Name" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
          </div>
          <Input label="Delivery Address" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Input label="Item Description" required value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} />
            </div>
            <Input label="Qty" type="number" min="1" value={itemQty} onChange={(e) => setItemQty(e.target.value)} />
            <Input label="Unit" value={itemUnit} onChange={(e) => setItemUnit(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Create Delivery Note</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
