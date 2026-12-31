import { supabase } from '@/lib/supabase';
import type { Expense, ExpenseCategory, Payment, PaymentMethod } from '@/types/database';

// --- PAYMENTS ---
export async function listPayments(businessId: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*, invoice:invoices(invoice_number, total_amount, balance_due), customer:customers(name, company_name), receipt:receipts(*)')
    .eq('business_id', businessId)
    .order('payment_date', { ascending: false });
  if (error) throw error;
  return ((data as Payment[]) ?? []).map((p) => ({
    ...p,
    receipt: Array.isArray(p.receipt) ? (p.receipt[0] ?? null) : p.receipt,
  }));
}

export async function recordInvoicePayment(params: {
  businessId: string;
  invoiceId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  idempotencyKey?: string;
}): Promise<{ payment: Payment; receipt: unknown; invoice_status: string; balance_due: number }> {
  const { data, error } = await supabase.rpc('record_invoice_payment', {
    p_business_id: params.businessId,
    p_invoice_id: params.invoiceId,
    p_amount: params.amount,
    p_payment_date: params.paymentDate,
    p_payment_method: params.paymentMethod,
    p_reference_number: params.referenceNumber || null,
    p_notes: params.notes || null,
    p_idempotency_key: params.idempotencyKey || `${params.invoiceId}-${Date.now()}`,
  });
  if (error) throw error;
  return data;
}

export async function refundPayment(params: {
  businessId: string;
  paymentId: string;
  refundAmount: number;
  reason?: string;
}): Promise<Payment> {
  const { data, error } = await supabase.rpc('refund_payment', {
    p_business_id: params.businessId,
    p_payment_id: params.paymentId,
    p_refund_amount: params.refundAmount,
    p_reason: params.reason || null,
  });
  if (error) throw error;
  return data as Payment;
}

// --- EXPENSES ---
export async function listExpenseCategories(businessId: string): Promise<ExpenseCategory[]> {
  const { data, error } = await supabase
    .from('expense_categories')
    .select('*')
    .eq('business_id', businessId)
    .order('name');
  if (error) throw error;
  return (data as ExpenseCategory[]) ?? [];
}

export async function createExpenseCategory(
  businessId: string,
  name: string,
  color = '#19396b'
): Promise<ExpenseCategory> {
  const { data, error } = await supabase
    .from('expense_categories')
    .insert({ business_id: businessId, name: name.trim(), color })
    .select()
    .single();
  if (error) throw error;
  return data as ExpenseCategory;
}

export async function listExpenses(businessId: string): Promise<Expense[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select('*, category:expense_categories(*)')
    .eq('business_id', businessId)
    .order('expense_date', { ascending: false });
  if (error) throw error;
  return (data as Expense[]) ?? [];
}

export async function saveExpense(
  businessId: string,
  payload: Partial<Expense>,
  expenseId?: string
): Promise<Expense> {
  if (expenseId) {
    const { data, error } = await supabase
      .from('expenses')
      .update(payload)
      .eq('id', expenseId)
      .eq('business_id', businessId)
      .select('*, category:expense_categories(*)')
      .single();
    if (error) throw error;
    return data as Expense;
  }
  const { data, error } = await supabase
    .from('expenses')
    .insert({ ...payload, business_id: businessId })
    .select('*, category:expense_categories(*)')
    .single();
  if (error) throw error;
  return data as Expense;
}

export async function deleteExpense(businessId: string, expenseId: string): Promise<void> {
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', expenseId)
    .eq('business_id', businessId);
  if (error) throw error;
}
