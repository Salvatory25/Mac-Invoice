import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileCheck2, Plus, Download, ArrowRightLeft, Link as LinkIcon, Check, X, Eye, Printer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listCustomers, listProducts } from '@/services/coreService';
import {
  convertQuotationToInvoice,
  createQuotation,
  listQuotations,
  updateQuotationStatus,
} from '@/services/documentService';
import { downloadQuotationPdf, exportElementToPdf } from '@/lib/pdf/documentPdf';
import { DocumentPreview } from '@/components/documents/DocumentPreview';
import { calculateDocumentTotals, formatMoney, SUPPORTED_CURRENCIES } from '@/lib/money';
import { addDaysISO, formatDate, todayISO } from '@/lib/utils';
import { LineItemsEditor, type EditableLineItem } from '@/components/documents/LineItemsEditor';
import { TemplateAndLogoPicker } from '@/components/documents/TemplateAndLogoPicker';
import { normalizeTemplateStyle } from '@/lib/templates';
import type { Quotation, TemplateStyle } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

export function QuotationsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, activeBusiness, businessSettings, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [modalOpen, setModalOpen] = useState(false);
  const [previewQuote, setPreviewQuote] = useState<Quotation | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const quotePreviewRef = useRef<HTMLDivElement>(null);
  const [customerId, setCustomerId] = useState('');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [expiryDate, setExpiryDate] = useState(addDaysISO(todayISO(), 14));
  const [currency, setCurrency] = useState(activeBusiness?.default_currency ?? 'TZS');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState(businessSettings?.default_terms_and_conditions ?? '');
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

  const { data: quotations = [], isLoading } = useQuery({
    queryKey: ['quotations', businessId],
    queryFn: () => listQuotations(businessId),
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

  const createMutation = useMutation({
    mutationFn: () => {
      const customer = customers.find((c) => c.id === customerId);
      if (!customer) throw new Error('Select a customer');
      return createQuotation(
        {
          customer,
          business: activeBusiness!,
          settings: businessSettings,
          issue_date: issueDate,
          expiry_date: expiryDate,
          currency,
          discount_type: 'none',
          discount_value: 0,
          notes,
          terms,
          template_style: templateStyle,
          issueImmediately: true,
          items,
        },
        user!.id
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['quotations', businessId] });
      setModalOpen(false);
      toast({ variant: 'success', title: 'Quotation created' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'sent' | 'accepted' | 'rejected' }) =>
      updateQuotationStatus(businessId, id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['quotations', businessId] });
      toast({ variant: 'success', title: 'Quotation status updated' });
    },
  });

  const convertMutation = useMutation({
    mutationFn: (quotationId: string) => convertQuotationToInvoice(businessId, quotationId),
    onSuccess: (invoice) => {
      qc.invalidateQueries({ queryKey: ['quotations', businessId] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      toast({ variant: 'success', title: `Converted to invoice ${invoice.invoice_number}` });
      navigate(`/app/invoices/${invoice.id}`);
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Conversion failed', message: err.message }),
  });

  const totals = calculateDocumentTotals(items);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quotations"
        description="Send proposals, share secure client approval links, and convert accepted quotations into invoices without duplication."
        actions={
          can('quotations.manage') ? (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> Create Quotation
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : quotations.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-5 w-5" />}
          title="No quotations yet"
          description="Create your first quotation to send pricing estimates and convert wins directly into invoices."
          action={
            can('quotations.manage') ? (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Create Quotation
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
                  <th className="px-4 py-3">Quotation #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Issue / Expiry</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-navy-900">{q.quotation_number}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {q.customer?.company_name || q.customer?.name || q.customer_snapshot?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{formatDate(q.issue_date)}</div>
                      <div className="text-slate-400">Expires {formatDate(q.expiry_date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(q.status)}>{formatStatusLabel(q.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                      {formatMoney(q.total_amount, q.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewQuote(q)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                          title="Preview & Download Exact PDF"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewQuote(q)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                          title="Download PDF"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const url = `${window.location.origin}/quote/${q.public_token}`;
                            navigator.clipboard.writeText(url);
                            toast({ variant: 'info', title: 'Approval link copied', message: url });
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          title="Copy customer approval link"
                        >
                          <LinkIcon className="h-4 w-4" />
                        </button>
                        {can('quotations.manage') && ['draft', 'sent'].includes(q.status) ? (
                          <>
                            <button
                              type="button"
                              onClick={() => statusMutation.mutate({ id: q.id, status: 'accepted' })}
                              className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"
                              title="Mark Accepted"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => statusMutation.mutate({ id: q.id, status: 'rejected' })}
                              className="rounded p-1.5 text-red-600 hover:bg-red-50"
                              title="Mark Rejected"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </>
                        ) : null}
                        {can('invoices.create') &&
                        !q.converted_invoice_id &&
                        ['sent', 'accepted'].includes(q.status) ? (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={convertMutation.isPending}
                            onClick={() => convertMutation.mutate(q.id)}
                          >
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Quotation" size="xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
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
              options={customers.map((c) => ({
                value: c.id,
                label: c.company_name || c.name,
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
              label="Expiry Date"
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <Textarea label="Terms" value={terms} onChange={(e) => setTerms(e.target.value)} />
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-sm font-bold text-navy-900">
              Total: {formatMoney(totals.total_amount, currency)}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Save &amp; Issue Quotation
              </Button>
            </div>
          </div>
        </form>
      </Modal>
      <Modal
        open={Boolean(previewQuote)}
        onClose={() => setPreviewQuote(null)}
        title={`Quotation Preview — ${previewQuote?.quotation_number ?? ''}`}
        size="xl"
      >
        {previewQuote ? (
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
                    if (quotePreviewRef.current) {
                      await exportElementToPdf(
                        quotePreviewRef.current,
                        `${previewQuote.quotation_number}.pdf`
                      );
                    } else {
                      await downloadQuotationPdf(previewQuote, businessSettings?.default_footer_note);
                    }
                  } finally {
                    setExportingPdf(false);
                  }
                }}
              >
                <Download className="h-3.5 w-3.5" /> Download Exact PDF
              </Button>
            </div>
            <div ref={quotePreviewRef}>
              <DocumentPreview
                title="Quotation"
                docNumber={previewQuote.quotation_number}
                status={previewQuote.status}
                issueDate={previewQuote.issue_date}
                secondaryDateLabel="Valid Until"
                secondaryDate={previewQuote.expiry_date}
                currency={previewQuote.currency}
                templateStyle={previewQuote.template_style}
                business={{
                  ...(previewQuote.business_snapshot ?? { name: activeBusiness?.name ?? 'Business' }),
                  logo_url: previewQuote.business_snapshot?.logo_url ?? activeBusiness?.logo_url ?? null,
                }}
                customer={previewQuote.customer_snapshot ?? previewQuote.customer ?? null}
                items={previewQuote.items ?? []}
                subtotal={previewQuote.subtotal}
                discountTotal={previewQuote.discount_total}
                taxTotal={previewQuote.tax_total}
                totalAmount={previewQuote.total_amount}
                terms={previewQuote.terms}
                notes={previewQuote.notes}
                footerNote={businessSettings?.default_footer_note}
              />
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
