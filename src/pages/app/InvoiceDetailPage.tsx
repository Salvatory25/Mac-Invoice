import { useState } from 'react';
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
import { downloadInvoicePdf } from '@/lib/pdf/documentPdf';
import { formatMoney } from '@/lib/money';
import { formatDate, todayISO } from '@/lib/utils';
import type { PaymentMethod } from '@/types/database';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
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

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('mobile_money');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [cancelReason, setCancelReason] = useState('');
  const [cnReason, setCnReason] = useState('');
  const [cnAmount, setCnAmount] = useState('');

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
            onClick={() => downloadInvoicePdf(invoice, businessSettings?.default_footer_note)}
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

      {/* Printable Invoice Preview (mirrors PDF output) */}
      <Card className="print-container overflow-hidden">
        <div
          className="px-6 py-6 text-white sm:px-8"
          style={{ backgroundColor: invoice.business_snapshot?.brand_primary_color || '#0b1d3a' }}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div>
              <h2 className="text-xl font-bold">{invoice.business_snapshot?.name || activeBusiness?.name}</h2>
              <p className="mt-1 text-xs opacity-85">
                {[
                  invoice.business_snapshot?.address_line1,
                  invoice.business_snapshot?.city,
                  invoice.business_snapshot?.country,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="text-xs opacity-85">
                {[invoice.business_snapshot?.email, invoice.business_snapshot?.phone]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
              {invoice.business_snapshot?.tin_number ? (
                <p className="mt-1 text-xs opacity-85">
                  TIN: {invoice.business_snapshot.tin_number}
                  {invoice.business_snapshot.vrn_number
                    ? ` • VRN: ${invoice.business_snapshot.vrn_number}`
                    : ''}
                </p>
              ) : null}
            </div>
            <div className="sm:text-right">
              <p className="text-2xl font-bold tracking-tight">INVOICE</p>
              <p className="mt-1 font-mono text-sm">{invoice.invoice_number}</p>
              <div className="mt-2">
                <Badge variant={statusBadgeVariant(invoice.status)}>
                  {formatStatusLabel(invoice.status)}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        <CardBody className="space-y-6 p-6 sm:p-8">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Bill To</p>
              <p className="mt-1 font-semibold text-slate-900">
                {invoice.customer_snapshot?.company_name || invoice.customer_snapshot?.name}
              </p>
              {invoice.customer_snapshot?.company_name ? (
                <p className="text-xs text-slate-600">Attn: {invoice.customer_snapshot.name}</p>
              ) : null}
              <p className="text-xs text-slate-500">
                {[
                  invoice.customer_snapshot?.address,
                  invoice.customer_snapshot?.city,
                  invoice.customer_snapshot?.country,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="text-xs text-slate-500">
                {[invoice.customer_snapshot?.email, invoice.customer_snapshot?.phone]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </div>

            <div className="space-y-1.5 text-sm sm:text-right">
              <p>
                <span className="text-slate-500">Issue Date:</span>{' '}
                <span className="font-medium text-slate-900">{formatDate(invoice.issue_date)}</span>
              </p>
              <p>
                <span className="text-slate-500">Due Date:</span>{' '}
                <span className="font-medium text-slate-900">{formatDate(invoice.due_date)}</span>
              </p>
              <p>
                <span className="text-slate-500">Currency:</span>{' '}
                <span className="font-medium text-slate-900">{invoice.currency}</span>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Unit Price</th>
                  <th className="px-4 py-2.5 text-right">Discount</th>
                  <th className="px-4 py-2.5 text-right">Tax</th>
                  <th className="px-4 py-2.5 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(invoice.items ?? []).map((item, idx) => (
                  <tr key={item.id ?? idx}>
                    <td className="px-4 py-2.5 text-slate-800">{item.description}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatMoney(item.unit_price, invoice.currency)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {item.line_discount > 0 ? formatMoney(item.line_discount, invoice.currency) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{item.tax_rate}%</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatMoney(item.line_total, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(invoice.subtotal, invoice.currency)}</span>
              </div>
              {invoice.discount_total > 0 ? (
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="tabular-nums text-red-600">
                    -{formatMoney(invoice.discount_total, invoice.currency)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span className="tabular-nums">{formatMoney(invoice.tax_total, invoice.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatMoney(invoice.total_amount, invoice.currency)}</span>
              </div>
              {invoice.amount_paid > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <span>Amount Paid</span>
                  <span className="tabular-nums">-{formatMoney(invoice.amount_paid, invoice.currency)}</span>
                </div>
              ) : null}
              {invoice.amount_credited > 0 ? (
                <div className="flex justify-between text-blue-700">
                  <span>Credit Notes Applied</span>
                  <span className="tabular-nums">-{formatMoney(invoice.amount_credited, invoice.currency)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy-900">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatMoney(invoice.balance_due, invoice.currency)}</span>
              </div>
            </div>
          </div>

          {invoice.payment_instructions || invoice.notes || invoice.terms ? (
            <div className="grid gap-4 border-t border-slate-100 pt-5 text-xs text-slate-600 sm:grid-cols-3">
              {invoice.payment_instructions ? (
                <div>
                  <p className="font-semibold text-slate-900">Payment Instructions</p>
                  <p className="mt-1 whitespace-pre-line">{invoice.payment_instructions}</p>
                </div>
              ) : null}
              {invoice.notes ? (
                <div>
                  <p className="font-semibold text-slate-900">Notes</p>
                  <p className="mt-1 whitespace-pre-line">{invoice.notes}</p>
                </div>
              ) : null}
              {invoice.terms ? (
                <div>
                  <p className="font-semibold text-slate-900">Terms &amp; Conditions</p>
                  <p className="mt-1 whitespace-pre-line">{invoice.terms}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardBody>
      </Card>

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
