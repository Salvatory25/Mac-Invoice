import { supabase } from '@/lib/supabase';
import { calculateDocumentTotals, calculateLineItem } from '@/lib/money';
import type {
  Business,
  BusinessSettings,
  BusinessSnapshot,
  CreditNote,
  Customer,
  CustomerSnapshot,
  DeliveryNote,
  DocumentLineItem,
  Invoice,
  ProformaInvoice,
  Quotation,
  Receipt,
  TemplateStyle,
} from '@/types/database';

export function buildCustomerSnapshot(customer: Customer): CustomerSnapshot {
  return {
    name: customer.name,
    company_name: customer.company_name,
    email: customer.email,
    phone: customer.phone,
    address: customer.address,
    city: customer.city,
    country: customer.country,
    tax_id: customer.tax_id,
  };
}

export function buildBusinessSnapshot(
  business: Business,
  settings?: BusinessSettings | null
): BusinessSnapshot {
  return {
    name: business.name,
    email: business.email,
    phone: business.phone,
    address_line1: business.address_line1,
    city: business.city,
    country: business.country,
    tin_number: business.tin_number,
    vrn_number: business.vrn_number,
    logo_url: business.logo_url,
    brand_primary_color: settings?.brand_primary_color ?? '#0b1d3a',
    authorized_signature_name: settings?.authorized_signature_name ?? null,
    authorized_signature_title: settings?.authorized_signature_title ?? null,
  };
}

// --- INVOICES ---
export async function listInvoices(businessId: string): Promise<Invoice[]> {
  // Refresh overdue flags first
  await supabase.rpc('refresh_overdue_invoices', { p_business_id: businessId });
  const { data, error } = await supabase
    .from('invoices')
    .select('*, customer:customers(*)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Invoice[]) ?? [];
}

export async function getInvoiceDetail(businessId: string, invoiceId: string): Promise<Invoice | null> {
  const { data, error } = await supabase
    .from('invoices')
    .select('*, customer:customers(*), items:invoice_items(*)')
    .eq('business_id', businessId)
    .eq('id', invoiceId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const inv = data as Invoice;
  if (inv.items) {
    inv.items.sort((a, b) => a.sort_order - b.sort_order);
  }
  return inv;
}

export interface SaveInvoiceInput {
  customer: Customer;
  business: Business;
  settings?: BusinessSettings | null;
  issue_date: string;
  due_date: string;
  currency: string;
  discount_type: 'none' | 'percent' | 'fixed';
  discount_value: number;
  notes?: string;
  terms?: string;
  payment_instructions?: string;
  template_style: TemplateStyle;
  issueImmediately?: boolean;
  items: Array<
    Pick<
      DocumentLineItem,
      'product_id' | 'description' | 'quantity' | 'unit' | 'unit_price' | 'discount_type' | 'discount_value' | 'tax_rate'
    >
  >;
}

export async function createInvoice(input: SaveInvoiceInput, userId: string): Promise<Invoice> {
  const { data: ent } = await supabase.rpc('check_subscription_entitlement', {
    p_business_id: input.business.id,
    p_resource: 'invoices',
  });
  if (ent && ent.allowed === false) {
    throw new Error(
      `Monthly invoice limit reached on ${ent.plan_name ?? 'your'} plan (${ent.current}/${ent.limit}). Upgrade your subscription to issue more invoices.`
    );
  }

  const { data: invoiceNumber, error: numErr } = await supabase.rpc('generate_next_document_number', {
    p_business_id: input.business.id,
    p_doc_type: 'invoice',
  });
  if (numErr) throw numErr;

  const totals = calculateDocumentTotals(input.items, input.discount_type, input.discount_value);
  const status = input.issueImmediately ? 'sent' : 'draft';

  const { data: invoice, error: invErr } = await supabase
    .from('invoices')
    .insert({
      business_id: input.business.id,
      customer_id: input.customer.id,
      invoice_number: invoiceNumber,
      status,
      issue_date: input.issue_date,
      due_date: input.due_date,
      currency: input.currency,
      subtotal: totals.subtotal,
      discount_type: input.discount_type,
      discount_value: input.discount_value,
      discount_total: totals.discount_total,
      tax_total: totals.tax_total,
      total_amount: totals.total_amount,
      amount_paid: 0,
      amount_credited: 0,
      balance_due: totals.total_amount,
      notes: input.notes || null,
      terms: input.terms || null,
      payment_instructions: input.payment_instructions || null,
      template_style: input.template_style,
      customer_snapshot: buildCustomerSnapshot(input.customer),
      business_snapshot: buildBusinessSnapshot(input.business, input.settings),
      issued_at: input.issueImmediately ? new Date().toISOString() : null,
      created_by: userId,
    })
    .select()
    .single();
  if (invErr) throw invErr;

  const itemRows = input.items.map((item, idx) => {
    const calc = calculateLineItem(item);
    return {
      invoice_id: invoice.id,
      business_id: input.business.id,
      product_id: item.product_id || null,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || 'unit',
      unit_price: item.unit_price,
      discount_type: item.discount_type,
      discount_value: item.discount_value,
      tax_rate: item.tax_rate,
      line_subtotal: calc.line_subtotal,
      line_discount: calc.line_discount,
      line_tax: calc.line_tax,
      line_total: calc.line_total,
      sort_order: idx,
    };
  });

  const { error: itemsErr } = await supabase.from('invoice_items').insert(itemRows);
  if (itemsErr) throw itemsErr;

  await supabase.from('audit_logs').insert({
    business_id: input.business.id,
    actor_id: userId,
    action: input.issueImmediately ? 'invoice.issued' : 'invoice.created',
    entity_type: 'invoice',
    entity_id: invoice.id,
    metadata: { invoice_number: invoiceNumber, total_amount: totals.total_amount, currency: input.currency },
  });

  return invoice as Invoice;
}

export async function updateDraftInvoice(
  invoiceId: string,
  input: SaveInvoiceInput
): Promise<Invoice> {
  const totals = calculateDocumentTotals(input.items, input.discount_type, input.discount_value);
  const status = input.issueImmediately ? 'sent' : 'draft';

  const { data: invoice, error: invErr } = await supabase
    .from('invoices')
    .update({
      customer_id: input.customer.id,
      status,
      issue_date: input.issue_date,
      due_date: input.due_date,
      currency: input.currency,
      subtotal: totals.subtotal,
      discount_type: input.discount_type,
      discount_value: input.discount_value,
      discount_total: totals.discount_total,
      tax_total: totals.tax_total,
      total_amount: totals.total_amount,
      balance_due: totals.total_amount,
      notes: input.notes || null,
      terms: input.terms || null,
      payment_instructions: input.payment_instructions || null,
      template_style: input.template_style,
      customer_snapshot: buildCustomerSnapshot(input.customer),
      business_snapshot: buildBusinessSnapshot(input.business, input.settings),
      issued_at: input.issueImmediately ? new Date().toISOString() : null,
    })
    .eq('id', invoiceId)
    .eq('business_id', input.business.id)
    .eq('status', 'draft')
    .select()
    .single();
  if (invErr) throw invErr;

  await supabase.from('invoice_items').delete().eq('invoice_id', invoiceId);
  const itemRows = input.items.map((item, idx) => {
    const calc = calculateLineItem(item);
    return {
      invoice_id: invoiceId,
      business_id: input.business.id,
      product_id: item.product_id || null,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || 'unit',
      unit_price: item.unit_price,
      discount_type: item.discount_type,
      discount_value: item.discount_value,
      tax_rate: item.tax_rate,
      line_subtotal: calc.line_subtotal,
      line_discount: calc.line_discount,
      line_tax: calc.line_tax,
      line_total: calc.line_total,
      sort_order: idx,
    };
  });
  const { error: itemsErr } = await supabase.from('invoice_items').insert(itemRows);
  if (itemsErr) throw itemsErr;

  return invoice as Invoice;
}

export async function issueInvoice(businessId: string, invoiceId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('invoices')
    .update({ status: 'sent', issued_at: new Date().toISOString() })
    .eq('id', invoiceId)
    .eq('business_id', businessId)
    .eq('status', 'draft');
  if (error) throw error;

  await supabase.from('audit_logs').insert({
    business_id: businessId,
    actor_id: userId,
    action: 'invoice.issued',
    entity_type: 'invoice',
    entity_id: invoiceId,
    metadata: {},
  });
}

export async function cancelInvoice(
  businessId: string,
  invoiceId: string,
  reason: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('invoices')
    .update({
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
      cancellation_reason: reason,
    })
    .eq('id', invoiceId)
    .eq('business_id', businessId);
  if (error) throw error;

  await supabase.from('audit_logs').insert({
    business_id: businessId,
    actor_id: userId,
    action: 'invoice.cancelled',
    entity_type: 'invoice',
    entity_id: invoiceId,
    metadata: { reason },
  });
}

export async function duplicateInvoice(
  business: Business,
  settings: BusinessSettings | null,
  sourceInvoice: Invoice,
  userId: string
): Promise<Invoice> {
  if (!sourceInvoice.customer || !sourceInvoice.items) {
    throw new Error('Invoice details are incomplete for duplication.');
  }
  return createInvoice(
    {
      customer: sourceInvoice.customer,
      business,
      settings,
      issue_date: new Date().toISOString().slice(0, 10),
      due_date: new Date(Date.now() + (settings?.default_payment_terms_days ?? 14) * 86400000)
        .toISOString()
        .slice(0, 10),
      currency: sourceInvoice.currency,
      discount_type: sourceInvoice.discount_type,
      discount_value: sourceInvoice.discount_value,
      notes: sourceInvoice.notes ?? undefined,
      terms: sourceInvoice.terms ?? undefined,
      payment_instructions: sourceInvoice.payment_instructions ?? undefined,
      template_style: sourceInvoice.template_style,
      issueImmediately: false,
      items: sourceInvoice.items,
    },
    userId
  );
}

// --- QUOTATIONS ---
export async function listQuotations(businessId: string): Promise<Quotation[]> {
  const { data, error } = await supabase
    .from('quotations')
    .select('*, customer:customers(*), items:quotation_items(*)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Quotation[]) ?? [];
}

export async function createQuotation(
  input: Omit<SaveInvoiceInput, 'due_date' | 'payment_instructions'> & { expiry_date: string },
  userId: string
): Promise<Quotation> {
  const { data: quotationNumber, error: numErr } = await supabase.rpc('generate_next_document_number', {
    p_business_id: input.business.id,
    p_doc_type: 'quotation',
  });
  if (numErr) throw numErr;

  const totals = calculateDocumentTotals(input.items, input.discount_type, input.discount_value);

  const { data: quotation, error } = await supabase
    .from('quotations')
    .insert({
      business_id: input.business.id,
      customer_id: input.customer.id,
      quotation_number: quotationNumber,
      status: input.issueImmediately ? 'sent' : 'draft',
      issue_date: input.issue_date,
      expiry_date: input.expiry_date,
      currency: input.currency,
      subtotal: totals.subtotal,
      discount_type: input.discount_type,
      discount_value: input.discount_value,
      discount_total: totals.discount_total,
      tax_total: totals.tax_total,
      total_amount: totals.total_amount,
      notes: input.notes || null,
      terms: input.terms || null,
      template_style: input.template_style,
      customer_snapshot: buildCustomerSnapshot(input.customer),
      business_snapshot: buildBusinessSnapshot(input.business, input.settings),
      created_by: userId,
    })
    .select()
    .single();
  if (error) throw error;

  const rows = input.items.map((item, idx) => {
    const calc = calculateLineItem(item);
    return {
      quotation_id: quotation.id,
      business_id: input.business.id,
      product_id: item.product_id || null,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || 'unit',
      unit_price: item.unit_price,
      discount_type: item.discount_type,
      discount_value: item.discount_value,
      tax_rate: item.tax_rate,
      line_subtotal: calc.line_subtotal,
      line_discount: calc.line_discount,
      line_tax: calc.line_tax,
      line_total: calc.line_total,
      sort_order: idx,
    };
  });
  const { error: itemErr } = await supabase.from('quotation_items').insert(rows);
  if (itemErr) throw itemErr;

  return quotation as Quotation;
}

export async function updateQuotationStatus(
  businessId: string,
  quotationId: string,
  status: Quotation['status']
): Promise<void> {
  const { error } = await supabase
    .from('quotations')
    .update({ status })
    .eq('id', quotationId)
    .eq('business_id', businessId);
  if (error) throw error;
}

export async function convertQuotationToInvoice(businessId: string, quotationId: string): Promise<Invoice> {
  const { data, error } = await supabase.rpc('convert_quotation_to_invoice', {
    p_business_id: businessId,
    p_quotation_id: quotationId,
  });
  if (error) throw error;
  return data as Invoice;
}

// --- PROFORMA INVOICES ---
export async function listProformas(businessId: string): Promise<ProformaInvoice[]> {
  const { data, error } = await supabase
    .from('proforma_invoices')
    .select('*, customer:customers(*), items:proforma_items(*)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as ProformaInvoice[]) ?? [];
}

export async function createProforma(
  input: Omit<SaveInvoiceInput, 'due_date'> & { valid_until?: string },
  userId: string
): Promise<ProformaInvoice> {
  const { data: proformaNumber, error: numErr } = await supabase.rpc('generate_next_document_number', {
    p_business_id: input.business.id,
    p_doc_type: 'proforma',
  });
  if (numErr) throw numErr;

  const totals = calculateDocumentTotals(input.items, input.discount_type, input.discount_value);

  const { data: proforma, error } = await supabase
    .from('proforma_invoices')
    .insert({
      business_id: input.business.id,
      customer_id: input.customer.id,
      proforma_number: proformaNumber,
      status: input.issueImmediately ? 'sent' : 'draft',
      issue_date: input.issue_date,
      valid_until: input.valid_until || null,
      currency: input.currency,
      subtotal: totals.subtotal,
      discount_total: totals.discount_total,
      tax_total: totals.tax_total,
      total_amount: totals.total_amount,
      notes: input.notes || null,
      terms: input.terms || null,
      payment_instructions: input.payment_instructions || null,
      template_style: input.template_style,
      customer_snapshot: buildCustomerSnapshot(input.customer),
      business_snapshot: buildBusinessSnapshot(input.business, input.settings),
      created_by: userId,
    })
    .select()
    .single();
  if (error) throw error;

  const rows = input.items.map((item, idx) => {
    const calc = calculateLineItem(item);
    return {
      proforma_id: proforma.id,
      business_id: input.business.id,
      product_id: item.product_id || null,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || 'unit',
      unit_price: item.unit_price,
      discount_type: item.discount_type,
      discount_value: item.discount_value,
      tax_rate: item.tax_rate,
      line_subtotal: calc.line_subtotal,
      line_discount: calc.line_discount,
      line_tax: calc.line_tax,
      line_total: calc.line_total,
      sort_order: idx,
    };
  });
  const { error: itemErr } = await supabase.from('proforma_items').insert(rows);
  if (itemErr) throw itemErr;

  return proforma as ProformaInvoice;
}

export async function convertProformaToInvoice(businessId: string, proformaId: string): Promise<Invoice> {
  const { data, error } = await supabase.rpc('convert_proforma_to_invoice', {
    p_business_id: businessId,
    p_proforma_id: proformaId,
  });
  if (error) throw error;
  return data as Invoice;
}

// --- RECEIPTS ---
export async function listReceipts(businessId: string): Promise<Receipt[]> {
  const { data, error } = await supabase
    .from('receipts')
    .select('*, invoice:invoices(invoice_number), customer:customers(*)')
    .eq('business_id', businessId)
    .order('issued_at', { ascending: false });
  if (error) throw error;
  return (data as Receipt[]) ?? [];
}

// --- CREDIT NOTES ---
export async function listCreditNotes(businessId: string): Promise<CreditNote[]> {
  const { data, error } = await supabase
    .from('credit_notes')
    .select('*, invoice:invoices(invoice_number), customer:customers(*), items:credit_note_items(*)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as CreditNote[]) ?? [];
}

export async function createAndApplyCreditNote(params: {
  business: Business;
  settings?: BusinessSettings | null;
  invoice: Invoice;
  reason: string;
  subtotal: number;
  taxRate: number;
  notes?: string;
  userId: string;
}): Promise<CreditNote> {
  const { data: cnNumber, error: numErr } = await supabase.rpc('generate_next_document_number', {
    p_business_id: params.business.id,
    p_doc_type: 'credit_note',
  });
  if (numErr) throw numErr;

  const calc = calculateLineItem({
    quantity: 1,
    unit_price: params.subtotal,
    discount_type: 'none',
    discount_value: 0,
    tax_rate: params.taxRate,
  });

  const { data: cn, error } = await supabase
    .from('credit_notes')
    .insert({
      business_id: params.business.id,
      invoice_id: params.invoice.id,
      customer_id: params.invoice.customer_id,
      credit_note_number: cnNumber,
      status: 'issued',
      issue_date: new Date().toISOString().slice(0, 10),
      currency: params.invoice.currency,
      reason: params.reason,
      subtotal: calc.line_subtotal,
      tax_total: calc.line_tax,
      total_amount: calc.line_total,
      notes: params.notes || null,
      customer_snapshot: params.invoice.customer_snapshot,
      business_snapshot: buildBusinessSnapshot(params.business, params.settings),
      created_by: params.userId,
    })
    .select()
    .single();
  if (error) throw error;

  await supabase.from('credit_note_items').insert({
    credit_note_id: cn.id,
    business_id: params.business.id,
    description: params.reason,
    quantity: 1,
    unit_price: params.subtotal,
    tax_rate: params.taxRate,
    line_subtotal: calc.line_subtotal,
    line_tax: calc.line_tax,
    line_total: calc.line_total,
    sort_order: 0,
  });

  const { data: applied, error: applyErr } = await supabase.rpc('apply_credit_note', {
    p_business_id: params.business.id,
    p_credit_note_id: cn.id,
  });
  if (applyErr) throw applyErr;
  return applied as CreditNote;
}

// --- DELIVERY NOTES ---
export async function listDeliveryNotes(businessId: string): Promise<DeliveryNote[]> {
  const { data, error } = await supabase
    .from('delivery_notes')
    .select('*, customer:customers(*), invoice:invoices(invoice_number)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as DeliveryNote[]) ?? [];
}

export async function createDeliveryNote(params: {
  business: Business;
  settings?: BusinessSettings | null;
  customer: Customer;
  invoiceId?: string | null;
  delivery_date: string;
  delivery_address?: string;
  recipient_name?: string;
  notes?: string;
  items: Array<{ description: string; quantity: number; unit: string }>;
  userId: string;
}): Promise<DeliveryNote> {
  const { data: dnNumber, error: numErr } = await supabase.rpc('generate_next_document_number', {
    p_business_id: params.business.id,
    p_doc_type: 'delivery_note',
  });
  if (numErr) throw numErr;

  const { data, error } = await supabase
    .from('delivery_notes')
    .insert({
      business_id: params.business.id,
      invoice_id: params.invoiceId || null,
      customer_id: params.customer.id,
      delivery_note_number: dnNumber,
      status: 'pending',
      delivery_date: params.delivery_date,
      delivery_address: params.delivery_address || params.customer.address || null,
      recipient_name: params.recipient_name || params.customer.name,
      notes: params.notes || null,
      items_json: params.items,
      customer_snapshot: buildCustomerSnapshot(params.customer),
      business_snapshot: buildBusinessSnapshot(params.business, params.settings),
      created_by: params.userId,
    })
    .select()
    .single();
  if (error) throw error;
  return data as DeliveryNote;
}

export async function updateDeliveryNoteStatus(
  businessId: string,
  deliveryNoteId: string,
  status: DeliveryNote['status']
): Promise<void> {
  const { error } = await supabase
    .from('delivery_notes')
    .update({ status })
    .eq('id', deliveryNoteId)
    .eq('business_id', businessId);
  if (error) throw error;
}
