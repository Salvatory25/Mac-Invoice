export type RoleKey = 'owner' | 'admin' | 'accountant' | 'sales' | 'viewer';

export type PermissionKey =
  | 'dashboard.view'
  | 'customers.view'
  | 'customers.manage'
  | 'products.view'
  | 'products.manage'
  | 'invoices.view'
  | 'invoices.create'
  | 'invoices.edit'
  | 'invoices.issue'
  | 'invoices.cancel'
  | 'quotations.view'
  | 'quotations.manage'
  | 'proformas.view'
  | 'proformas.manage'
  | 'payments.view'
  | 'payments.record'
  | 'payments.refund'
  | 'receipts.view'
  | 'credit_notes.view'
  | 'credit_notes.manage'
  | 'delivery_notes.view'
  | 'delivery_notes.manage'
  | 'expenses.view'
  | 'expenses.manage'
  | 'reports.view'
  | 'reports.export'
  | 'ai.use'
  | 'team.view'
  | 'team.manage'
  | 'settings.view'
  | 'settings.manage'
  | 'subscription.view'
  | 'subscription.manage'
  | 'audit.view';

export type InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';
export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'converted';
export type ProformaStatus = 'draft' | 'sent' | 'converted' | 'cancelled';
export type CreditNoteStatus = 'draft' | 'issued' | 'applied' | 'void';
export type DeliveryNoteStatus = 'pending' | 'dispatched' | 'delivered' | 'cancelled';

export type PaymentMethod =
  | 'cash'
  | 'bank_transfer'
  | 'mobile_money'
  | 'card'
  | 'cheque'
  | 'other';

export type PaymentStatus = 'pending' | 'confirmed' | 'failed' | 'refunded' | 'partially_refunded';

export type SubscriptionStatus =
  | 'pending_verification'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'grace_period'
  | 'expired'
  | 'cancelled';

export type BillingCycle = 'monthly' | 'semi_annual' | 'annual';

export type TemplateStyle =
  | 'royal_violet'
  | 'charcoal_gold'
  | 'corporate_navy'
  | 'geometric_amber'
  | 'cobalt_yellow'
  | 'obsidian_lime'
  | 'emerald_executive'
  | 'minimal_slate'
  | 'classic_navy'
  | 'modern_minimal'
  | 'executive_slate';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: 'en' | 'sw';
  is_super_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  business_type: string | null;
  industry: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  country: string;
  tin_number: string | null;
  vrn_number: string | null;
  logo_url: string | null;
  default_currency: string;
  timezone: string;
  date_format: string;
  language: 'en' | 'sw';
  is_suspended: boolean;
  suspension_reason: string | null;
  onboarding_completed: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BusinessMembership {
  id: string;
  business_id: string;
  user_id: string;
  role: RoleKey;
  status: 'active' | 'suspended' | 'removed';
  invited_by: string | null;
  joined_at: string;
  created_at: string;
  updated_at: string;
  business?: Business;
  profile?: Profile;
}

export interface BusinessSettings {
  id: string;
  business_id: string;
  invoice_prefix: string;
  invoice_next_number: number;
  quotation_prefix: string;
  quotation_next_number: number;
  proforma_prefix: string;
  proforma_next_number: number;
  receipt_prefix: string;
  receipt_next_number: number;
  credit_note_prefix: string;
  credit_note_next_number: number;
  delivery_note_prefix: string;
  delivery_note_next_number: number;
  default_tax_name: string;
  default_tax_rate: number;
  default_payment_terms_days: number;
  default_payment_instructions: string | null;
  default_terms_and_conditions: string | null;
  default_footer_note: string | null;
  authorized_signature_name: string | null;
  authorized_signature_title: string | null;
  brand_primary_color: string;
  default_template_style: TemplateStyle;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  business_id: string;
  customer_type: 'business' | 'individual';
  name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string;
  tax_id: string | null;
  notes: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductCategory {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  business_id: string;
  category_id: string | null;
  item_type: 'product' | 'service';
  name: string;
  sku: string | null;
  description: string | null;
  unit: string;
  unit_price: number;
  currency: string;
  tax_rate: number;
  is_taxable: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: ProductCategory | null;
}

export interface DocumentLineItem {
  id?: string;
  product_id?: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_type: 'none' | 'percent' | 'fixed';
  discount_value: number;
  tax_rate: number;
  line_subtotal: number;
  line_discount: number;
  line_tax: number;
  line_total: number;
  sort_order: number;
}

export interface CustomerSnapshot {
  name: string;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  tax_id?: string | null;
}

export interface BusinessSnapshot {
  name: string;
  email?: string | null;
  phone?: string | null;
  address_line1?: string | null;
  city?: string | null;
  country?: string | null;
  tin_number?: string | null;
  vrn_number?: string | null;
  logo_url?: string | null;
  brand_primary_color?: string;
  authorized_signature_name?: string | null;
  authorized_signature_title?: string | null;
}

export interface Invoice {
  id: string;
  business_id: string;
  customer_id: string;
  quotation_id: string | null;
  proforma_id: string | null;
  invoice_number: string;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string;
  currency: string;
  subtotal: number;
  discount_type: 'none' | 'percent' | 'fixed';
  discount_value: number;
  discount_total: number;
  tax_total: number;
  total_amount: number;
  amount_paid: number;
  amount_credited: number;
  balance_due: number;
  notes: string | null;
  terms: string | null;
  payment_instructions: string | null;
  template_style: TemplateStyle;
  customer_snapshot: CustomerSnapshot | null;
  business_snapshot: BusinessSnapshot | null;
  issued_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  items?: DocumentLineItem[];
}

export interface Quotation {
  id: string;
  business_id: string;
  customer_id: string;
  quotation_number: string;
  status: QuotationStatus;
  issue_date: string;
  expiry_date: string;
  currency: string;
  subtotal: number;
  discount_type: 'none' | 'percent' | 'fixed';
  discount_value: number;
  discount_total: number;
  tax_total: number;
  total_amount: number;
  notes: string | null;
  terms: string | null;
  template_style: TemplateStyle;
  public_token: string;
  converted_invoice_id: string | null;
  accepted_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  customer_snapshot: CustomerSnapshot | null;
  business_snapshot: BusinessSnapshot | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  items?: DocumentLineItem[];
}

export interface ProformaInvoice {
  id: string;
  business_id: string;
  customer_id: string;
  proforma_number: string;
  status: ProformaStatus;
  issue_date: string;
  valid_until: string | null;
  currency: string;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total_amount: number;
  notes: string | null;
  terms: string | null;
  payment_instructions: string | null;
  template_style?: TemplateStyle;
  converted_invoice_id: string | null;
  customer_snapshot: CustomerSnapshot | null;
  business_snapshot: BusinessSnapshot | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  items?: DocumentLineItem[];
}

export interface Payment {
  id: string;
  business_id: string;
  invoice_id: string;
  customer_id: string;
  amount: number;
  currency: string;
  payment_date: string;
  payment_method: PaymentMethod;
  reference_number: string | null;
  provider_name: string | null;
  provider_transaction_id: string | null;
  idempotency_key: string | null;
  status: PaymentStatus;
  refunded_amount: number;
  notes: string | null;
  recorded_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  invoice?: Invoice;
  customer?: Customer;
  receipt?: Receipt | null;
}

export interface Receipt {
  id: string;
  business_id: string;
  payment_id: string;
  invoice_id: string;
  customer_id: string;
  receipt_number: string;
  amount: number;
  currency: string;
  payment_method: PaymentMethod;
  payment_reference: string | null;
  payment_date: string;
  customer_snapshot: CustomerSnapshot | null;
  business_snapshot: BusinessSnapshot | null;
  issued_at: string;
  created_at: string;
  invoice?: Invoice;
  customer?: Customer;
}

export interface CreditNote {
  id: string;
  business_id: string;
  invoice_id: string;
  customer_id: string;
  credit_note_number: string;
  status: CreditNoteStatus;
  issue_date: string;
  currency: string;
  reason: string;
  subtotal: number;
  tax_total: number;
  total_amount: number;
  notes: string | null;
  customer_snapshot: CustomerSnapshot | null;
  business_snapshot: BusinessSnapshot | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  invoice?: Invoice;
  customer?: Customer;
  items?: DocumentLineItem[];
}

export interface DeliveryNote {
  id: string;
  business_id: string;
  invoice_id: string | null;
  customer_id: string;
  delivery_note_number: string;
  status: DeliveryNoteStatus;
  delivery_date: string;
  delivery_address: string | null;
  recipient_name: string | null;
  notes: string | null;
  items_json: Array<{ description: string; quantity: number; unit: string }>;
  customer_snapshot: CustomerSnapshot | null;
  business_snapshot: BusinessSnapshot | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  customer?: Customer;
  invoice?: Invoice | null;
}

export interface ExpenseCategory {
  id: string;
  business_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Expense {
  id: string;
  business_id: string;
  category_id: string | null;
  supplier_name: string | null;
  description: string;
  amount: number;
  currency: string;
  expense_date: string;
  payment_method: PaymentMethod;
  reference_number: string | null;
  receipt_url: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  category?: ExpenseCategory | null;
}

export interface Notification {
  id: string;
  business_id: string;
  user_id: string | null;
  type: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  currency: string;
  monthly_price: number;
  semi_annual_price: number;
  annual_price: number;
  trial_days: number;
  max_invoices_per_month: number | null;
  max_users: number | null;
  max_customers: number | null;
  max_ai_queries_per_month: number | null;
  storage_limit_mb: number;
  features: Record<string, boolean>;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  business_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  billing_cycle: BillingCycle;
  trial_ends_at: string | null;
  current_period_start: string;
  current_period_end: string;
  grace_period_ends_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  plan?: SubscriptionPlan;
  business?: Business;
}

export interface PaymentTransaction {
  id: string;
  business_id: string;
  subscription_id: string | null;
  provider: string;
  provider_reference: string | null;
  amount: number;
  currency: string;
  status: 'pending' | 'confirmed' | 'failed' | 'refunded';
  metadata: Record<string, unknown>;
  verified_at: string | null;
  created_at: string;
  business?: Business;
}

export interface SupportTicket {
  id: string;
  business_id: string | null;
  user_id: string;
  subject: string;
  category: 'billing' | 'technical' | 'account' | 'feature_request' | 'other';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
  description: string;
  created_at: string;
  updated_at: string;
  business?: Business | null;
  profile?: Profile | null;
}

export interface SupportReply {
  id: string;
  ticket_id: string;
  user_id: string;
  is_admin_reply: boolean;
  message: string;
  created_at: string;
  profile?: Profile | null;
}

export interface AuditLog {
  id: string;
  business_id: string | null;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor?: Profile | null;
}

export interface Invitation {
  id: string;
  business_id: string;
  email: string;
  role: RoleKey;
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  invited_by: string;
  expires_at: string;
  created_at: string;
}
