import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Plus, RotateCcw, Download } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listInvoices } from '@/services/documentService';
import { listPayments, recordInvoicePayment, refundPayment } from '@/services/financeService';
import { downloadReceiptPdf } from '@/lib/pdf/documentPdf';
import { formatMoney, roundMoney, toDecimal } from '@/lib/money';
import { formatDate, getPaymentMethodLabel, todayISO } from '@/lib/utils';
import type { Payment, PaymentMethod } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

export function PaymentsPage() {
  const qc = useQueryClient();
  const { activeBusiness, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [recordOpen, setRecordOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<Payment | null>(null);
  const [methodFilter, setMethodFilter] = useState<string>('all');

  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mobile_money');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['payments', businessId],
    queryFn: () => listPayments(businessId),
    enabled: Boolean(businessId),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices', businessId],
    queryFn: () => listInvoices(businessId),
    enabled: Boolean(businessId),
  });

  const openInvoices = useMemo(
    () =>
      invoices.filter(
        (i) => ['sent', 'partially_paid', 'overdue'].includes(i.status) && Number(i.balance_due) > 0
      ),
    [invoices]
  );

  const selectedInvoice = openInvoices.find((i) => i.id === invoiceId);

  const recordMut = useMutation({
    mutationFn: () =>
      recordInvoicePayment({
        businessId,
        invoiceId,
        amount: Number(amount),
        paymentDate,
        paymentMethod,
        referenceNumber: reference,
        notes,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments', businessId] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      qc.invalidateQueries({ queryKey: ['receipts', businessId] });
      setRecordOpen(false);
      setReference('');
      setNotes('');
      toast({ variant: 'success', title: 'Payment recorded & receipt issued' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Payment failed', message: err.message }),
  });

  const refundMut = useMutation({
    mutationFn: () =>
      refundPayment({
        businessId,
        paymentId: refundTarget!.id,
        refundAmount: Number(refundAmount),
        reason: refundReason,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments', businessId] });
      qc.invalidateQueries({ queryKey: ['invoices', businessId] });
      setRefundTarget(null);
      setRefundReason('');
      toast({ variant: 'info', title: 'Refund recorded & invoice balance updated' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Refund failed', message: err.message }),
  });

  const filtered = useMemo(
    () =>
      methodFilter === 'all'
        ? payments
        : payments.filter((p) => p.payment_method === methodFilter),
    [payments, methodFilter]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Track full and partial customer payments across Cash, Bank Transfer, and Mobile Money (M-Pesa, Tigo Pesa, Airtel Money)."
        actions={
          can('payments.record') ? (
            <Button onClick={() => setRecordOpen(true)}>
              <Plus className="h-4 w-4" /> Record Payment
            </Button>
          ) : null
        }
      />

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Filter by method:</span>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="all">All Methods</option>
            <option value="mobile_money">Mobile Money</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </select>
        </div>
        <p className="text-xs text-slate-500">{filtered.length} payment record(s)</p>
      </Card>

      {isLoading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="No payments recorded"
          description="Record payments against issued invoices to automatically generate receipts and update balances."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Invoice / Customer</th>
                  <th className="px-4 py-3">Method &amp; Ref</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const refundable = roundMoney(
                    toDecimal(p.amount).minus(toDecimal(p.refunded_amount))
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-xs text-slate-600">{formatDate(p.payment_date)}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-navy-900">
                          {p.invoice?.invoice_number || '—'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {p.customer?.company_name || p.customer?.name || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{getPaymentMethodLabel(p.payment_method)}</div>
                        {p.reference_number ? (
                          <div className="font-mono text-[11px] text-slate-400">
                            Ref: {p.reference_number}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusBadgeVariant(p.status)}>
                          {formatStatusLabel(p.status)}
                        </Badge>
                        {p.refunded_amount > 0 ? (
                          <p className="mt-0.5 text-[11px] text-red-600">
                            Refunded: {formatMoney(p.refunded_amount, p.currency)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-emerald-700">
                        {formatMoney(p.amount, p.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {p.receipt ? (
                            <button
                              type="button"
                              onClick={() => downloadReceiptPdf(p.receipt!)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                              title="Download Receipt PDF"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          ) : null}
                          {can('payments.refund') && refundable > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(p);
                                setRefundAmount(String(refundable));
                              }}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              title="Record Refund"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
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

      <Modal open={recordOpen} onClose={() => setRecordOpen(false)} title="Record Customer Payment">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            recordMut.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Invoice"
            required
            value={invoiceId}
            onChange={(e) => {
              setInvoiceId(e.target.value);
              const inv = openInvoices.find((i) => i.id === e.target.value);
              if (inv) setAmount(String(inv.balance_due));
            }}
            placeholder="Select open invoice..."
            options={openInvoices.map((i) => ({
              value: i.id,
              label: `${i.invoice_number} — ${i.customer?.company_name || i.customer?.name || ''} (Bal: ${formatMoney(i.balance_due, i.currency)})`,
            }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={`Amount (${selectedInvoice?.currency || activeBusiness?.default_currency || 'TZS'})`}
              type="number"
              step="0.01"
              min="0.01"
              max={selectedInvoice?.balance_due}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Input
              label="Payment Date"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </div>
          <Select
            label="Payment Method"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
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
            label="Transaction Reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. MPESA-REF / Bank Slip #"
          />
          <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRecordOpen(false)}>Cancel</Button>
            <Button type="submit" loading={recordMut.isPending}>Confirm Payment</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title="Record Payment Refund"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            refundMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label={`Refund Amount (${refundTarget?.currency || 'TZS'})`}
            type="number"
            step="0.01"
            min="0.01"
            required
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
          />
          <Textarea
            label="Refund Reason"
            required
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={refundMut.isPending}>
              Confirm Refund
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
