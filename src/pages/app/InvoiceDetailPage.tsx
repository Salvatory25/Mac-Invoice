import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Download,
  Printer,
  Send,
  Copy,
  Ban,
  CreditCard,
  Edit2,
  Mail,
  FileMinus2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  cancelInvoice,
  createAndApplyCreditNote,
  duplicateInvoice,
  getInvoiceDetail,
  issueInvoice,
} from '@/services/documentService';
import { recordInvoicePayment } from '@/services/financeService';
import { sendDocumentEmail } from '@/services/platformService';
import { downloadInvoicePdf, exportElementToPdf } from '@/lib/pdf/documentPdf';
import { formatMoney } from '@/lib/money';
import { formatDate, todayISO } from '@/lib/utils';
import type { PaymentMethod, TemplateStyle } from '@/types/database';
import { DocumentPreview } from '@/components/documents/DocumentPreview';
import { DOCUMENT_TEMPLATES, normalizeTemplateStyle } from '@/lib/templates';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Alert, LoadingSpinner } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, activeBusiness, businessSettings, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cnModalOpen, setCnModalOpen] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('mobile_money');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [cancelReason, setCancelReason] = useState('');
  const [cnReason, setCnReason] = useState('');
  const [cnAmount, setCnAmount] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<TemplateStyle | null>(null);

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice', businessId, id],
    queryFn: () => getInvoiceDetail(businessId, id!),
    enabled: Boolean(businessId && id),
  });

  const issueMutation = useMutation({
    mutationFn: () => issueInvoice(businessId, id!, user!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice', businessId, id] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      toast({ variant: 'success', title: 'Invoice issued' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      recordInvoicePayment({
        businessId,
        invoiceId: id!,
        amount: Number(payAmount),
        paymentDate: payDate,
        paymentMethod: payMethod,
        referenceNumber: payRef,
        notes: payNotes,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice', businessId, id] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      qc.invalidateQueries({ queryKey: ['payments', businessId] });
      qc.invalidateQueries({ queryKey: ['receipts', businessId] });
      setPayModalOpen(false);
      toast({ variant: 'success', title: 'Payment recorded & receipt generated' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Payment error', message: err.message }),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelInvoice(businessId, id!, cancelReason || 'Cancelled by user', user!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice', businessId, id] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      setCancelModalOpen(false);
      toast({ variant: 'info', title: 'Invoice cancelled with audit log' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const cnMutation = useMutation({
    mutationFn: () =>
      createAndApplyCreditNote({
        business: activeBusiness!,
        settings: businessSettings,
        invoice: invoice!,
        reason: cnReason,
        subtotal: Number(cnAmount),
        taxRate: 0,
        userId: user!.id,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice', businessId, id] });
      qc.invalidateQueries({ queryKey: ['credit_notes', businessId] });
      setCnModalOpen(false);
      toast({ variant: 'success', title: 'Credit note issued and applied' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const handleDuplicate = async () => {
    if (!activeBusiness || !invoice || !user) return;
    try {
      const copy = await duplicateInvoice(activeBusiness, businessSettings, invoice, user.id);
      toast({ variant: 'success', title: `Duplicated as ${copy.invoice_number}` });
      navigate(`/app/invoices/${copy.id}`);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Duplication failed',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  };

  const handleSendEmail = async () => {
    if (!invoice) return;
    const recipient = invoice.customer?.email || invoice.customer_snapshot?.email;
    if (!recipient) {
      toast({ variant: 'error', title: 'Customer has no email address on file' });
      return;
    }
    setSendingEmail(true);
    try {
      const res = await sendDocumentEmail({
        businessId,
        to: recipient,
        subject: `Invoice ${invoice.invoice_number} from ${activeBusiness?.name}`,
        html: `<p>Dear ${invoice.customer_snapshot?.name || 'Customer'},</p><p>Please find invoice <strong>${invoice.invoice_number}</strong> for <strong>${formatMoney(invoice.total_amount, invoice.currency)}</strong> due on ${formatDate(invoice.due_date)}.</p>`,
        entityType: 'invoice',
        entityId: invoice.id,
      });
      toast({
        variant: res.status === 'sent' ? 'success' : 'info',
        title: res.status === 'sent' ? 'Email sent' : 'Email provider status',
        message: res.message,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Email delivery unavailable',
        message:
          err instanceof Error
            ? err.message
            : 'Configure Resend Edge Function secrets to enable live email delivery.',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  if (isLoading) return <LoadingSpinner />;
  if (!invoice) return <Alert variant="error">Invoice not found.</Alert>;

  const activeTemplate = normalizeTemplateStyle(previewTemplate ?? invoice.template_style);
  const mergedBusinessSnapshot = {
    ...(invoice.business_snapshot ?? { name: activeBusiness?.name ?? 'Business' }),
    logo_url: invoice.business_snapshot?.logo_url ?? activeBusiness?.logo_url ?? null,
  };

  const canPay =
    can('payments.record') &&
    ['sent', 'partially_paid', 'overdue'].includes(invoice.status) &&
    Number(invoice.balance_due) > 0;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/app/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Invoices
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status === 'draft' && can('invoices.edit') ? (
            <Link to={`/app/invoices/${invoice.id}/edit`}>
              <Button variant="outline" size="sm">
                <Edit2 className="h-3.5 w-3.5" /> Edit Draft
              </Button>
            </Link>
          ) : null}
          {invoice.status === 'draft' && can('invoices.issue') ? (
            <Button size="sm" loading={issueMutation.isPending} onClick={() => issueMutation.mutate()}>
              <Send className="h-3.5 w-3.5" /> Issue Invoice
            </Button>
          ) : null}
          {canPay ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setPayAmount(String(invoice.balance_due));
                setPayModalOpen(true);
              }}
            >
              <CreditCard className="h-3.5 w-3.5" /> Record Payment
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            loading={exportingPdf}
            onClick={async () => {
              setExportingPdf(true);
              try {
                if (previewRef.current) {
                  await exportElementToPdf(previewRef.current, `${invoice.invoice_number}.pdf`);
                } else {
                  await downloadInvoicePdf(
                    {
                      ...invoice,
                      template_style: activeTemplate,
                      business_snapshot: mergedBusinessSnapshot,
                    },
                    businessSettings?.default_footer_note
                  );
                }
              } catch {
                await downloadInvoicePdf(
                  {
                    ...invoice,
                    template_style: activeTemplate,
                    business_snapshot: mergedBusinessSnapshot,
                  },
                  businessSettings?.default_footer_note
                );
              } finally {
                setExportingPdf(false);
              }
            }}
          >
            <Download className="h-3.5 w-3.5" /> Download PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print
          </Button>
          <Button variant="outline" size="sm" loading={sendingEmail} onClick={handleSendEmail}>
            <Mail className="h-3.5 w-3.5" /> Email
          </Button>
          {can('invoices.create') ? (
            <Button variant="outline" size="sm" onClick={handleDuplicate}>
              <Copy className="h-3.5 w-3.5" /> Duplicate
            </Button>
          ) : null}
          {invoice.status !== 'draft' && invoice.status !== 'cancelled' && can('credit_notes.manage') ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCnAmount(String(invoice.balance_due));
                setCnModalOpen(true);
              }}
            >
              <FileMinus2 className="h-3.5 w-3.5" /> Credit Note
            </Button>
          ) : null}
          {invoice.status !== 'cancelled' && invoice.status !== 'paid' && can('invoices.cancel') ? (
            <Button variant="danger" size="sm" onClick={() => setCancelModalOpen(true)}>
              <Ban className="h-3.5 w-3.5" /> Cancel
            </Button>
          ) : null}
        </div>
      </div>

      {/* Live Template Switcher */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
        <span className="text-xs font-semibold text-slate-600">Preview &amp; PDF Template:</span>
        <div className="flex flex-wrap gap-1.5">
          {DOCUMENT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setPreviewTemplate(tpl.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeTemplate === tpl.id
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tpl.name}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Invoice Preview (captured 1:1 into downloaded PDF) */}
      <div ref={previewRef}>
        <DocumentPreview
          title="Invoice"
          docNumber={invoice.invoice_number}
          status={invoice.status}
          issueDate={invoice.issue_date}
          secondaryDateLabel="Due Date"
          secondaryDate={invoice.due_date}
          currency={invoice.currency}
          templateStyle={activeTemplate}
          business={mergedBusinessSnapshot}
          customer={invoice.customer_snapshot ?? invoice.customer ?? null}
          items={invoice.items ?? []}
          subtotal={invoice.subtotal}
          discountTotal={invoice.discount_total}
          taxTotal={invoice.tax_total}
          totalAmount={invoice.total_amount}
          amountPaid={invoice.amount_paid}
          amountCredited={invoice.amount_credited}
          balanceDue={invoice.balance_due}
          paymentInstructions={invoice.payment_instructions}
          terms={invoice.terms}
          notes={invoice.notes}
          footerNote={businessSettings?.default_footer_note}
        />
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={`Record Payment — ${invoice.invoice_number}`}
        description={`Outstanding balance: ${formatMoney(invoice.balance_due, invoice.currency)}. A receipt will be generated automatically.`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            payMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={`Amount (${invoice.currency})`}
              type="number"
              step="0.01"
              min="0.01"
              max={invoice.balance_due}
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
            <Input
              label="Payment Date"
              type="date"
              required
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
          </div>
          <Select
            label="Payment Method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            options={[
              { value: 'mobile_money', label: 'Mobile Money (M-Pesa / Tigo Pesa / Airtel Money)' },
              { value: 'bank_transfer', label: 'Bank Transfer' },
              { value: 'cash', label: 'Cash' },
              { value: 'card', label: 'Card' },
              { value: 'cheque', label: 'Cheque' },
              { value: 'other', label: 'Other' },
            ]}
          />
          <Input
            label="Reference / Transaction ID"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
            placeholder="e.g. MPESA-9X8K2L1"
          />
          <Textarea label="Notes" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} />
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={payMutation.isPending}>
              Confirm Payment &amp; Issue Receipt
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Invoice Modal */}
      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Invoice"
        description="Cancelling an invoice is recorded in the business audit log."
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cancelMutation.mutate();
          }}
          className="space-y-4"
        >
          <Textarea
            label="Cancellation Reason"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Explain why this invoice is being cancelled..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCancelModalOpen(false)}>
              Keep Invoice
            </Button>
            <Button type="submit" variant="danger" loading={cancelMutation.isPending}>
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Credit Note Modal */}
      <Modal
        open={cnModalOpen}
        onClose={() => setCnModalOpen(false)}
        title={`Issue Credit Note for ${invoice.invoice_number}`}
        description="Adjusts invoice balance without modifying the original issued invoice."
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cnMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label={`Credit Amount (${invoice.currency})`}
            type="number"
            step="0.01"
            min="0.01"
            max={invoice.total_amount}
            required
            value={cnAmount}
            onChange={(e) => setCnAmount(e.target.value)}
          />
          <Textarea
            label="Reason for Credit Note"
            required
            value={cnReason}
            onChange={(e) => setCnReason(e.target.value)}
            placeholder="e.g. Returned items, billing adjustment..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCnModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={cnMutation.isPending}>
              Issue &amp; Apply Credit Note
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
