-- ============================================================================
-- Mac-Invoice â€” Migration 0001: Core Multi-Tenant SaaS Schema
-- Company: MacTech Digital
-- Financial Precision: NUMERIC(18,2) / NUMERIC(18,4) â€” NO floating-point types
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. PROFILES (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'sw')),
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically create profile on new auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. ROLES & PERMISSIONS (RBAC Reference Tables)
CREATE TABLE IF NOT EXISTS public.roles (
  key TEXT PRIMARY KEY CHECK (key IN ('owner', 'admin', 'accountant', 'sales', 'viewer')),
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.permissions (
  key TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_key TEXT NOT NULL REFERENCES public.roles(key) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role_key, permission_key)
);

-- 3. BUSINESSES (Tenants)
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  business_type TEXT,
  industry TEXT,
  email TEXT,
  phone TEXT,
  website TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  country TEXT NOT NULL DEFAULT 'Tanzania',
  tin_number TEXT,
  vrn_number TEXT,
  logo_url TEXT,
  default_currency TEXT NOT NULL DEFAULT 'TZS',
  timezone TEXT NOT NULL DEFAULT 'Africa/Dar_es_Salaam',
  date_format TEXT NOT NULL DEFAULT 'dd MMM yyyy',
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'sw')),
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  suspension_reason TEXT,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. BUSINESS MEMBERSHIPS
CREATE TABLE IF NOT EXISTS public.business_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL REFERENCES public.roles(key),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'removed')),
  invited_by UUID REFERENCES public.profiles(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, user_id)
);

-- 5. INVITATIONS
CREATE TABLE IF NOT EXISTS public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL REFERENCES public.roles(key),
  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  invited_by UUID NOT NULL REFERENCES public.profiles(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. BUSINESS SETTINGS
CREATE TABLE IF NOT EXISTS public.business_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE CASCADE,
  invoice_prefix TEXT NOT NULL DEFAULT 'INV',
  invoice_next_number INTEGER NOT NULL DEFAULT 1001 CHECK (invoice_next_number > 0),
  quotation_prefix TEXT NOT NULL DEFAULT 'QTN',
  quotation_next_number INTEGER NOT NULL DEFAULT 1001 CHECK (quotation_next_number > 0),
  proforma_prefix TEXT NOT NULL DEFAULT 'PRO',
  proforma_next_number INTEGER NOT NULL DEFAULT 1001 CHECK (proforma_next_number > 0),
  receipt_prefix TEXT NOT NULL DEFAULT 'RCT',
  receipt_next_number INTEGER NOT NULL DEFAULT 1001 CHECK (receipt_next_number > 0),
  credit_note_prefix TEXT NOT NULL DEFAULT 'CRN',
  credit_note_next_number INTEGER NOT NULL DEFAULT 1001 CHECK (credit_note_next_number > 0),
  delivery_note_prefix TEXT NOT NULL DEFAULT 'DLN',
  delivery_note_next_number INTEGER NOT NULL DEFAULT 1001 CHECK (delivery_note_next_number > 0),
  default_tax_name TEXT NOT NULL DEFAULT 'VAT',
  default_tax_rate NUMERIC(6,2) NOT NULL DEFAULT 18.00 CHECK (default_tax_rate >= 0 AND default_tax_rate <= 100),
  default_payment_terms_days INTEGER NOT NULL DEFAULT 14 CHECK (default_payment_terms_days >= 0),
  default_payment_instructions TEXT,
  default_terms_and_conditions TEXT,
  default_footer_note TEXT,
  authorized_signature_name TEXT,
  authorized_signature_title TEXT,
  brand_primary_color TEXT NOT NULL DEFAULT '#0b1d3a',
  default_template_style TEXT NOT NULL DEFAULT 'classic_navy' CHECK (default_template_style IN ('classic_navy', 'modern_minimal', 'executive_slate')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. DOCUMENT TEMPLATES
CREATE TABLE IF NOT EXISTS public.document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  document_type TEXT NOT NULL CHECK (document_type IN ('invoice', 'quotation', 'proforma', 'receipt', 'credit_note', 'delivery_note')),
  style_key TEXT NOT NULL DEFAULT 'classic_navy',
  primary_color TEXT NOT NULL DEFAULT '#0b1d3a',
  show_logo BOOLEAN NOT NULL DEFAULT TRUE,
  show_signature BOOLEAN NOT NULL DEFAULT TRUE,
  footer_text TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CUSTOMERS
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_type TEXT NOT NULL DEFAULT 'business' CHECK (customer_type IN ('business', 'individual')),
  name TEXT NOT NULL,
  company_name TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  city TEXT,
  country TEXT NOT NULL DEFAULT 'Tanzania',
  tax_id TEXT,
  notes TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. PRODUCT CATEGORIES & PRODUCTS/SERVICES
CREATE TABLE IF NOT EXISTS public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, name)
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.product_categories(id) ON DELETE SET NULL,
  item_type TEXT NOT NULL DEFAULT 'service' CHECK (item_type IN ('product', 'service')),
  name TEXT NOT NULL,
  sku TEXT,
  description TEXT,
  unit TEXT NOT NULL DEFAULT 'unit',
  unit_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  tax_rate NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  is_taxable BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. QUOTATIONS & QUOTATION ITEMS
CREATE TABLE IF NOT EXISTS public.quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  quotation_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired', 'converted')),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TZS',
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'fixed')),
  discount_value NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  discount_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  total_amount NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  terms TEXT,
  template_style TEXT NOT NULL DEFAULT 'classic_navy',
  public_token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(20), 'hex'),
  converted_invoice_id UUID UNIQUE,
  accepted_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  rejection_reason TEXT,
  customer_snapshot JSONB,
  business_snapshot JSONB,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, quotation_number)
);

CREATE TABLE IF NOT EXISTS public.quotation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity NUMERIC(18,4) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'unit',
  unit_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'fixed')),
  discount_value NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  tax_rate NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
  line_subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_discount NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_tax NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 11. PROFORMA INVOICES & ITEMS
CREATE TABLE IF NOT EXISTS public.proforma_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  proforma_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'converted', 'cancelled')),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE,
  currency TEXT NOT NULL DEFAULT 'TZS',
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  total_amount NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  terms TEXT,
  payment_instructions TEXT,
  converted_invoice_id UUID UNIQUE,
  customer_snapshot JSONB,
  business_snapshot JSONB,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, proforma_number)
);

CREATE TABLE IF NOT EXISTS public.proforma_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proforma_id UUID NOT NULL REFERENCES public.proforma_invoices(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity NUMERIC(18,4) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'unit',
  unit_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'fixed')),
  discount_value NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  tax_rate NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
  line_subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_discount NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_tax NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 12. INVOICES & INVOICE ITEMS
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  quotation_id UUID REFERENCES public.quotations(id) ON DELETE SET NULL,
  proforma_id UUID REFERENCES public.proforma_invoices(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TZS',
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'fixed')),
  discount_value NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  discount_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  tax_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  total_amount NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  amount_paid NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  amount_credited NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (amount_credited >= 0),
  balance_due NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  notes TEXT,
  terms TEXT,
  payment_instructions TEXT,
  template_style TEXT NOT NULL DEFAULT 'classic_navy',
  customer_snapshot JSONB,
  business_snapshot JSONB,
  issued_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity NUMERIC(18,4) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'unit',
  unit_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'fixed')),
  discount_value NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  tax_rate NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
  line_subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_discount NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_tax NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 13. PAYMENTS & RECEIPTS
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  amount NUMERIC(18,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'mobile_money', 'card', 'cheque', 'other')),
  reference_number TEXT,
  provider_name TEXT,
  provider_transaction_id TEXT,
  idempotency_key TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'failed', 'refunded', 'partially_refunded')),
  refunded_amount NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id),
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  payment_id UUID NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  receipt_number TEXT NOT NULL,
  amount NUMERIC(18,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  payment_method TEXT NOT NULL,
  payment_reference TEXT,
  payment_date DATE NOT NULL,
  customer_snapshot JSONB,
  business_snapshot JSONB,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, receipt_number)
);

-- 14. CREDIT NOTES & ITEMS
CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  credit_note_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('draft', 'issued', 'applied', 'void')),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  currency TEXT NOT NULL DEFAULT 'TZS',
  reason TEXT NOT NULL,
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_total NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
  total_amount NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  customer_snapshot JSONB,
  business_snapshot JSONB,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, credit_note_number)
);

CREATE TABLE IF NOT EXISTS public.credit_note_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_id UUID NOT NULL REFERENCES public.credit_notes(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity NUMERIC(18,4) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  tax_rate NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
  line_subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_tax NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 15. DELIVERY NOTES
CREATE TABLE IF NOT EXISTS public.delivery_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  delivery_note_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'dispatched', 'delivered', 'cancelled')),
  delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
  delivery_address TEXT,
  recipient_name TEXT,
  notes TEXT,
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  customer_snapshot JSONB,
  business_snapshot JSONB,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, delivery_note_number)
);

-- 16. EXPENSE CATEGORIES & EXPENSES
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#19396b',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, name)
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  supplier_name TEXT,
  description TEXT NOT NULL,
  amount NUMERIC(18,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'bank_transfer', 'mobile_money', 'card', 'cheque', 'other')),
  reference_number TEXT,
  receipt_url TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. NOTIFICATIONS & PREFERENCES & COMMUNICATION LOGS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_invoice_sent BOOLEAN NOT NULL DEFAULT TRUE,
  email_payment_received BOOLEAN NOT NULL DEFAULT TRUE,
  email_invoice_overdue BOOLEAN NOT NULL DEFAULT TRUE,
  sms_reminders_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.communication_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
  recipient TEXT NOT NULL,
  subject TEXT,
  entity_type TEXT,
  entity_id UUID,
  provider TEXT,
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'failed', 'unconfigured')),
  error_message TEXT,
  sent_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. SUBSCRIPTIONS, PLANS, ENTITLEMENTS & BILLING TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  currency TEXT NOT NULL DEFAULT 'TZS',
  monthly_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (monthly_price >= 0),
  semi_annual_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (semi_annual_price >= 0),
  annual_price NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (annual_price >= 0),
  trial_days INTEGER NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
  max_invoices_per_month INTEGER,
  max_users INTEGER,
  max_customers INTEGER,
  max_ai_queries_per_month INTEGER,
  storage_limit_mb INTEGER NOT NULL DEFAULT 500,
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  limit_value INTEGER,
  UNIQUE (plan_id, feature_key)
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id),
  status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing', 'active', 'past_due', 'grace_period', 'expired', 'cancelled')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'semi_annual', 'annual')),
  trial_ends_at TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  grace_period_ends_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  provider_reference TEXT UNIQUE,
  amount NUMERIC(18,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'failed', 'refunded')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. AUDIT LOGS, SUPPORT TICKETS, AI USAGE & EXPLICIT SUPPORT ACCESS GRANTS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES public.businesses(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'technical' CHECK (category IN ('billing', 'technical', 'account', 'feature_request', 'other')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_admin_reply BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  granted_by UUID NOT NULL REFERENCES public.profiles(id),
  granted_to_admin UUID NOT NULL REFERENCES public.profiles(id),
  reason TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  provider TEXT NOT NULL DEFAULT 'deterministic',
  tokens_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES FOR MULTI-TENANT PERFORMANCE
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.business_memberships(user_id, status);
CREATE INDEX IF NOT EXISTS idx_memberships_business ON public.business_memberships(business_id, status);
CREATE INDEX IF NOT EXISTS idx_customers_business ON public.customers(business_id, is_archived);
CREATE INDEX IF NOT EXISTS idx_products_business ON public.products(business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_invoices_business_status ON public.invoices(business_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON public.invoices(business_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);
CREATE INDEX IF NOT EXISTS idx_quotations_business_status ON public.quotations(business_id, status);
CREATE INDEX IF NOT EXISTS idx_proformas_business_status ON public.proforma_invoices(business_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_business_date ON public.payments(business_id, payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_receipts_business ON public.receipts(business_id, issued_at);
CREATE INDEX IF NOT EXISTS idx_credit_notes_business ON public.credit_notes(business_id, invoice_id);
CREATE INDEX IF NOT EXISTS idx_delivery_notes_business ON public.delivery_notes(business_id);
CREATE INDEX IF NOT EXISTS idx_expenses_business_date ON public.expenses(business_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_notifications_business_user ON public.notifications(business_id, user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_business_created ON public.audit_logs(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_business_created ON public.ai_usage(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_business ON public.support_tickets(business_id, status);

-- Updated_at triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'businesses', 'business_memberships', 'business_settings',
    'document_templates', 'customers', 'products', 'quotations',
    'proforma_invoices', 'invoices', 'payments', 'credit_notes',
    'delivery_notes', 'expenses', 'notification_preferences',
    'subscription_plans', 'subscriptions', 'support_tickets'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;


-- ============================================================================
-- Mac-Invoice â€” Migration 0002: Multi-Tenant Row Level Security & RBAC Helpers
-- Enforces strict tenant isolation at the PostgreSQL layer.
-- ============================================================================

-- Helper: Is current user a super admin?
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

-- Helper: Is current user an active member of a given business?
CREATE OR REPLACE FUNCTION public.is_business_member(p_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_memberships bm
    JOIN public.businesses b ON b.id = bm.business_id
    WHERE bm.business_id = p_business_id
      AND bm.user_id = auth.uid()
      AND bm.status = 'active'
      AND b.is_suspended = FALSE
  );
$$;

-- Helper: Get active role for current user in a business
CREATE OR REPLACE FUNCTION public.get_business_role(p_business_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT bm.role
  FROM public.business_memberships bm
  WHERE bm.business_id = p_business_id
    AND bm.user_id = auth.uid()
    AND bm.status = 'active'
  LIMIT 1;
$$;

-- Helper: Check fine-grained permission for current user in a business
CREATE OR REPLACE FUNCTION public.has_business_permission(p_business_id UUID, p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_memberships bm
    JOIN public.businesses b ON b.id = bm.business_id
    JOIN public.role_permissions rp ON rp.role_key = bm.role
    WHERE bm.business_id = p_business_id
      AND bm.user_id = auth.uid()
      AND bm.status = 'active'
      AND b.is_suspended = FALSE
      AND rp.permission_key = p_permission
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proforma_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proforma_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_note_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- RBAC reference tables: readable by authenticated users
CREATE POLICY "roles_read" ON public.roles FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "permissions_read" ON public.permissions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "role_permissions_read" ON public.role_permissions FOR SELECT TO authenticated USING (TRUE);

-- PROFILES: users read/update own profile; super admins read all profiles; business peers can see member names
CREATE POLICY "profiles_select_own_or_peer" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.business_memberships m1
      JOIN public.business_memberships m2 ON m1.business_id = m2.business_id
      WHERE m1.user_id = auth.uid() AND m2.user_id = profiles.id AND m1.status = 'active'
    )
  );

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    -- Prevent privilege escalation to super_admin from client
    AND is_super_admin = (SELECT p.is_super_admin FROM public.profiles p WHERE p.id = auth.uid())
  );

-- BUSINESSES: members can view their business; owner/admin can update; super admins can view/suspend
CREATE POLICY "businesses_select" ON public.businesses
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.business_memberships bm
      WHERE bm.business_id = businesses.id AND bm.user_id = auth.uid() AND bm.status = 'active'
    )
    OR public.is_super_admin()
  );

CREATE POLICY "businesses_update" ON public.businesses
  FOR UPDATE TO authenticated
  USING (
    public.has_business_permission(id, 'settings.manage')
    OR public.is_super_admin()
  );

-- BUSINESS MEMBERSHIPS
CREATE POLICY "memberships_select" ON public.business_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_business_member(business_id)
    OR public.is_super_admin()
  );

CREATE POLICY "memberships_manage" ON public.business_memberships
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'team.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'team.manage'));

-- INVITATIONS
CREATE POLICY "invitations_tenant" ON public.invitations
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'team.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'team.manage'));

-- BUSINESS SETTINGS & TEMPLATES
CREATE POLICY "settings_select" ON public.business_settings
  FOR SELECT TO authenticated USING (public.is_business_member(business_id));

CREATE POLICY "settings_manage" ON public.business_settings
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'settings.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'settings.manage'));

CREATE POLICY "templates_select" ON public.document_templates
  FOR SELECT TO authenticated USING (public.is_business_member(business_id));

CREATE POLICY "templates_manage" ON public.document_templates
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'settings.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'settings.manage'));

-- CUSTOMERS
CREATE POLICY "customers_select" ON public.customers
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'customers.view'));

CREATE POLICY "customers_manage" ON public.customers
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'customers.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'customers.manage'));

-- PRODUCTS & CATEGORIES
CREATE POLICY "product_categories_select" ON public.product_categories
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'products.view'));

CREATE POLICY "product_categories_manage" ON public.product_categories
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'products.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'products.manage'));

CREATE POLICY "products_select" ON public.products
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'products.view'));

CREATE POLICY "products_manage" ON public.products
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'products.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'products.manage'));

-- INVOICES & ITEMS (Strictly tenant-isolated â€” NO automatic super-admin access to private tenant financials)
CREATE POLICY "invoices_select" ON public.invoices
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'invoices.view'));

CREATE POLICY "invoices_insert" ON public.invoices
  FOR INSERT TO authenticated WITH CHECK (public.has_business_permission(business_id, 'invoices.create'));

CREATE POLICY "invoices_update" ON public.invoices
  FOR UPDATE TO authenticated
  USING (public.has_business_permission(business_id, 'invoices.edit'))
  WITH CHECK (public.has_business_permission(business_id, 'invoices.edit'));

CREATE POLICY "invoices_delete_draft" ON public.invoices
  FOR DELETE TO authenticated
  USING (status = 'draft' AND public.has_business_permission(business_id, 'invoices.cancel'));

CREATE POLICY "invoice_items_select" ON public.invoice_items
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'invoices.view'));

CREATE POLICY "invoice_items_manage" ON public.invoice_items
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'invoices.edit'))
  WITH CHECK (public.has_business_permission(business_id, 'invoices.create'));

-- QUOTATIONS & ITEMS
CREATE POLICY "quotations_select" ON public.quotations
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'quotations.view'));

CREATE POLICY "quotations_manage" ON public.quotations
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'quotations.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'quotations.manage'));

CREATE POLICY "quotation_items_select" ON public.quotation_items
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'quotations.view'));

CREATE POLICY "quotation_items_manage" ON public.quotation_items
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'quotations.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'quotations.manage'));

-- PROFORMA INVOICES & ITEMS
CREATE POLICY "proformas_select" ON public.proforma_invoices
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'proformas.view'));

CREATE POLICY "proformas_manage" ON public.proforma_invoices
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'proformas.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'proformas.manage'));

CREATE POLICY "proforma_items_select" ON public.proforma_items
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'proformas.view'));

CREATE POLICY "proforma_items_manage" ON public.proforma_items
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'proformas.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'proformas.manage'));

-- PAYMENTS & RECEIPTS
CREATE POLICY "payments_select" ON public.payments
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'payments.view'));

CREATE POLICY "payments_insert" ON public.payments
  FOR INSERT TO authenticated WITH CHECK (public.has_business_permission(business_id, 'payments.record'));

CREATE POLICY "payments_update" ON public.payments
  FOR UPDATE TO authenticated USING (public.has_business_permission(business_id, 'payments.refund'));

CREATE POLICY "receipts_select" ON public.receipts
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'receipts.view'));

CREATE POLICY "receipts_insert" ON public.receipts
  FOR INSERT TO authenticated WITH CHECK (public.has_business_permission(business_id, 'payments.record'));

-- CREDIT NOTES & DELIVERY NOTES
CREATE POLICY "credit_notes_select" ON public.credit_notes
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'credit_notes.view'));

CREATE POLICY "credit_notes_manage" ON public.credit_notes
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'credit_notes.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'credit_notes.manage'));

CREATE POLICY "credit_note_items_select" ON public.credit_note_items
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'credit_notes.view'));

CREATE POLICY "credit_note_items_manage" ON public.credit_note_items
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'credit_notes.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'credit_notes.manage'));

CREATE POLICY "delivery_notes_select" ON public.delivery_notes
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'delivery_notes.view'));

CREATE POLICY "delivery_notes_manage" ON public.delivery_notes
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'delivery_notes.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'delivery_notes.manage'));

-- EXPENSES & CATEGORIES
CREATE POLICY "expense_categories_select" ON public.expense_categories
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'expenses.view'));

CREATE POLICY "expense_categories_manage" ON public.expense_categories
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'expenses.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'expenses.manage'));

CREATE POLICY "expenses_select" ON public.expenses
  FOR SELECT TO authenticated USING (public.has_business_permission(business_id, 'expenses.view'));

CREATE POLICY "expenses_manage" ON public.expenses
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'expenses.manage'))
  WITH CHECK (public.has_business_permission(business_id, 'expenses.manage'));

-- NOTIFICATIONS, PREFERENCES & COMM LOGS
CREATE POLICY "notifications_select" ON public.notifications
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id) AND (user_id IS NULL OR user_id = auth.uid()));

CREATE POLICY "notifications_update" ON public.notifications
  FOR UPDATE TO authenticated
  USING (public.is_business_member(business_id) AND (user_id IS NULL OR user_id = auth.uid()));

CREATE POLICY "notifications_insert" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (public.is_business_member(business_id));

CREATE POLICY "notification_prefs_own" ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_business_member(business_id))
  WITH CHECK (user_id = auth.uid() AND public.is_business_member(business_id));

CREATE POLICY "comm_logs_select" ON public.communication_logs
  FOR SELECT TO authenticated USING (public.is_business_member(business_id));

CREATE POLICY "comm_logs_insert" ON public.communication_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_business_member(business_id));

-- SUBSCRIPTIONS & PLANS
CREATE POLICY "plans_public_read" ON public.subscription_plans
  FOR SELECT USING (is_active = TRUE OR public.is_super_admin());

CREATE POLICY "plans_admin_manage" ON public.subscription_plans
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY "entitlements_read" ON public.subscription_entitlements
  FOR SELECT USING (TRUE);

CREATE POLICY "entitlements_admin_manage" ON public.subscription_entitlements
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY "subscriptions_select" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id) OR public.is_super_admin());

CREATE POLICY "subscriptions_manage" ON public.subscriptions
  FOR UPDATE TO authenticated
  USING (public.has_business_permission(business_id, 'subscription.manage') OR public.is_super_admin());

CREATE POLICY "payment_tx_select" ON public.payment_transactions
  FOR SELECT TO authenticated
  USING (public.has_business_permission(business_id, 'subscription.view') OR public.is_super_admin());

-- AUDIT LOGS
CREATE POLICY "audit_logs_select" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    (business_id IS NOT NULL AND public.has_business_permission(business_id, 'audit.view'))
    OR public.is_super_admin()
  );

CREATE POLICY "audit_logs_insert" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    (business_id IS NULL AND public.is_super_admin())
    OR public.is_business_member(business_id)
  );

-- SUPPORT TICKETS & REPLIES & GRANTS
CREATE POLICY "support_tickets_select" ON public.support_tickets
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (business_id IS NOT NULL AND public.is_business_member(business_id))
    OR public.is_super_admin()
  );

CREATE POLICY "support_tickets_insert" ON public.support_tickets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "support_tickets_update" ON public.support_tickets
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "support_replies_select" ON public.support_replies
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = support_replies.ticket_id
        AND (t.user_id = auth.uid() OR (t.business_id IS NOT NULL AND public.is_business_member(t.business_id)) OR public.is_super_admin())
    )
  );

CREATE POLICY "support_replies_insert" ON public.support_replies
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "support_grants_policy" ON public.support_access_grants
  FOR ALL TO authenticated
  USING (public.has_business_permission(business_id, 'settings.manage') OR public.is_super_admin())
  WITH CHECK (public.has_business_permission(business_id, 'settings.manage'));

-- AI USAGE
CREATE POLICY "ai_usage_select" ON public.ai_usage
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id) OR public.is_super_admin());

CREATE POLICY "ai_usage_insert" ON public.ai_usage
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.has_business_permission(business_id, 'ai.use'));


-- ============================================================================
-- Mac-Invoice â€” Migration 0003: Transactional Financial RPCs & Enforcement
-- All financial state transitions execute atomically in PostgreSQL.
-- ============================================================================

-- 1. Create a new Business + Owner Membership + Default Settings + Trial Subscription
CREATE OR REPLACE FUNCTION public.create_business_with_owner(
  p_name TEXT,
  p_slug TEXT,
  p_business_type TEXT DEFAULT NULL,
  p_industry TEXT DEFAULT NULL,
  p_country TEXT DEFAULT 'Tanzania',
  p_email TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_address_line1 TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_currency TEXT DEFAULT 'TZS',
  p_timezone TEXT DEFAULT 'Africa/Dar_es_Salaam',
  p_tin_number TEXT DEFAULT NULL,
  p_vrn_number TEXT DEFAULT NULL
)
RETURNS public.businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_business public.businesses;
  v_default_plan_id UUID;
  v_trial_days INTEGER := 14;
  v_unique_slug TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Ensure profile exists
  INSERT INTO public.profiles (id, email)
  SELECT u.id, u.email FROM auth.users u WHERE u.id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  v_unique_slug := LOWER(REGEXP_REPLACE(COALESCE(NULLIF(TRIM(p_slug), ''), p_name), '[^a-zA-Z0-9]+', '-', 'g'));
  v_unique_slug := TRIM(BOTH '-' FROM v_unique_slug) || '-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 6);

  INSERT INTO public.businesses (
    name, slug, business_type, industry, country, email, phone,
    address_line1, city, default_currency, timezone, tin_number, vrn_number,
    onboarding_completed, created_by
  )
  VALUES (
    TRIM(p_name), v_unique_slug, p_business_type, p_industry,
    COALESCE(NULLIF(p_country, ''), 'Tanzania'), p_email, p_phone,
    p_address_line1, p_city, COALESCE(NULLIF(p_currency, ''), 'TZS'),
    COALESCE(NULLIF(p_timezone, ''), 'Africa/Dar_es_Salaam'),
    p_tin_number, p_vrn_number, TRUE, v_user_id
  )
  RETURNING * INTO v_business;

  INSERT INTO public.business_memberships (business_id, user_id, role, status)
  VALUES (v_business.id, v_user_id, 'owner', 'active');

  INSERT INTO public.business_settings (business_id)
  VALUES (v_business.id);

  -- Default expense categories
  INSERT INTO public.expense_categories (business_id, name, color)
  VALUES
    (v_business.id, 'Office & Rent', '#0b1d3a'),
    (v_business.id, 'Utilities & Internet', '#19396b'),
    (v_business.id, 'Transport & Fuel', '#2563eb'),
    (v_business.id, 'Salaries & Allowances', '#0f766e'),
    (v_business.id, 'Supplies & Equipment', '#b45309'),
    (v_business.id, 'Marketing & Sales', '#7c3aed'),
    (v_business.id, 'Bank & Mobile Money Fees', '#64748b');

  -- Assign default unlimited plan with trial if available
  SELECT id, trial_days INTO v_default_plan_id, v_trial_days
  FROM public.subscription_plans
  WHERE is_active = TRUE
  ORDER BY CASE WHEN code = 'unlimited' THEN 0 ELSE 1 END, sort_order ASC
  LIMIT 1;

  IF v_default_plan_id IS NOT NULL THEN
    INSERT INTO public.subscriptions (
      business_id, plan_id, status, billing_cycle,
      trial_ends_at, current_period_start, current_period_end
    )
    VALUES (
      v_business.id,
      v_default_plan_id,
      CASE WHEN v_trial_days > 0 THEN 'trialing' ELSE 'active' END,
      'monthly',
      CASE WHEN v_trial_days > 0 THEN NOW() + (v_trial_days || ' days')::INTERVAL ELSE NULL END,
      NOW(),
      NOW() + (GREATEST(v_trial_days, 30) || ' days')::INTERVAL
    );
  END IF;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_business.id, v_user_id, 'business.created', 'business', v_business.id, jsonb_build_object('name', v_business.name));

  RETURN v_business;
END;
$$;

-- 2. Atomic Document Number Generator (Concurrency-Safe Row Lock)
CREATE OR REPLACE FUNCTION public.generate_next_document_number(
  p_business_id UUID,
  p_doc_type TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix TEXT;
  v_next INTEGER;
  v_formatted TEXT;
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized tenant access';
  END IF;

  IF p_doc_type = 'invoice' THEN
    SELECT invoice_prefix, invoice_next_number INTO v_prefix, v_next
    FROM public.business_settings WHERE business_id = p_business_id FOR UPDATE;
    UPDATE public.business_settings SET invoice_next_number = v_next + 1 WHERE business_id = p_business_id;
  ELSIF p_doc_type = 'quotation' THEN
    SELECT quotation_prefix, quotation_next_number INTO v_prefix, v_next
    FROM public.business_settings WHERE business_id = p_business_id FOR UPDATE;
    UPDATE public.business_settings SET quotation_next_number = v_next + 1 WHERE business_id = p_business_id;
  ELSIF p_doc_type = 'proforma' THEN
    SELECT proforma_prefix, proforma_next_number INTO v_prefix, v_next
    FROM public.business_settings WHERE business_id = p_business_id FOR UPDATE;
    UPDATE public.business_settings SET proforma_next_number = v_next + 1 WHERE business_id = p_business_id;
  ELSIF p_doc_type = 'receipt' THEN
    SELECT receipt_prefix, receipt_next_number INTO v_prefix, v_next
    FROM public.business_settings WHERE business_id = p_business_id FOR UPDATE;
    UPDATE public.business_settings SET receipt_next_number = v_next + 1 WHERE business_id = p_business_id;
  ELSIF p_doc_type = 'credit_note' THEN
    SELECT credit_note_prefix, credit_note_next_number INTO v_prefix, v_next
    FROM public.business_settings WHERE business_id = p_business_id FOR UPDATE;
    UPDATE public.business_settings SET credit_note_next_number = v_next + 1 WHERE business_id = p_business_id;
  ELSIF p_doc_type = 'delivery_note' THEN
    SELECT delivery_note_prefix, delivery_note_next_number INTO v_prefix, v_next
    FROM public.business_settings WHERE business_id = p_business_id FOR UPDATE;
    UPDATE public.business_settings SET delivery_note_next_number = v_next + 1 WHERE business_id = p_business_id;
  ELSE
    RAISE EXCEPTION 'Invalid document type: %', p_doc_type;
  END IF;

  v_formatted := COALESCE(v_prefix, 'DOC') || '-' || LPAD(COALESCE(v_next, 1)::TEXT, 5, '0');
  RETURN v_formatted;
END;
$$;

-- 3. Backend Subscription Entitlement Enforcement
CREATE OR REPLACE FUNCTION public.check_subscription_entitlement(
  p_business_id UUID,
  p_resource TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub public.subscriptions;
  v_plan public.subscription_plans;
  v_current_count INTEGER := 0;
  v_limit INTEGER := NULL;
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized tenant access';
  END IF;

  SELECT * INTO v_sub FROM public.subscriptions WHERE business_id = p_business_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', TRUE, 'reason', 'no_subscription_record');
  END IF;

  IF v_sub.status IN ('expired', 'cancelled') THEN
    RETURN jsonb_build_object('allowed', FALSE, 'reason', 'subscription_inactive', 'status', v_sub.status);
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_sub.plan_id;

  IF p_resource = 'invoices' THEN
    v_limit := v_plan.max_invoices_per_month;
    SELECT COUNT(*) INTO v_current_count
    FROM public.invoices
    WHERE business_id = p_business_id
      AND created_at >= date_trunc('month', NOW());
  ELSIF p_resource = 'customers' THEN
    v_limit := v_plan.max_customers;
    SELECT COUNT(*) INTO v_current_count
    FROM public.customers
    WHERE business_id = p_business_id AND is_archived = FALSE;
  ELSIF p_resource = 'users' THEN
    v_limit := v_plan.max_users;
    SELECT COUNT(*) INTO v_current_count
    FROM public.business_memberships
    WHERE business_id = p_business_id AND status = 'active';
  ELSIF p_resource = 'ai_queries' THEN
    v_limit := v_plan.max_ai_queries_per_month;
    SELECT COUNT(*) INTO v_current_count
    FROM public.ai_usage
    WHERE business_id = p_business_id
      AND created_at >= date_trunc('month', NOW());
  END IF;

  IF v_limit IS NOT NULL AND v_current_count >= v_limit THEN
    RETURN jsonb_build_object(
      'allowed', FALSE,
      'reason', 'plan_limit_reached',
      'resource', p_resource,
      'current', v_current_count,
      'limit', v_limit,
      'plan_name', v_plan.name
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', TRUE,
    'resource', p_resource,
    'current', v_current_count,
    'limit', v_limit,
    'plan_name', v_plan.name
  );
END;
$$;

-- 4. Atomic Payment Recording + Automatic Unique Receipt + Balance Recalculation
CREATE OR REPLACE FUNCTION public.record_invoice_payment(
  p_business_id UUID,
  p_invoice_id UUID,
  p_amount NUMERIC(18,2),
  p_payment_date DATE,
  p_payment_method TEXT,
  p_reference_number TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_invoice public.invoices;
  v_existing_payment public.payments;
  v_payment public.payments;
  v_receipt public.receipts;
  v_receipt_number TEXT;
  v_new_paid NUMERIC(18,2);
  v_new_balance NUMERIC(18,2);
  v_new_status TEXT;
BEGIN
  IF NOT public.has_business_permission(p_business_id, 'payments.record') THEN
    RAISE EXCEPTION 'Insufficient permissions to record payments';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  -- Idempotency check to prevent duplicate payments
  IF p_idempotency_key IS NOT NULL AND TRIM(p_idempotency_key) <> '' THEN
    SELECT * INTO v_existing_payment
    FROM public.payments
    WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      SELECT * INTO v_receipt FROM public.receipts WHERE payment_id = v_existing_payment.id;
      RETURN jsonb_build_object('payment', row_to_json(v_existing_payment), 'receipt', row_to_json(v_receipt), 'idempotent_replay', TRUE);
    END IF;
  END IF;

  -- Row-lock the invoice
  SELECT * INTO v_invoice
  FROM public.invoices
  WHERE id = p_invoice_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found for this business';
  END IF;

  IF v_invoice.status IN ('draft', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot record payment against a % invoice', v_invoice.status;
  END IF;

  IF v_invoice.balance_due <= 0 THEN
    RAISE EXCEPTION 'Invoice is already fully settled';
  END IF;

  IF p_amount > v_invoice.balance_due THEN
    RAISE EXCEPTION 'Payment amount (%) exceeds outstanding balance (%)', p_amount, v_invoice.balance_due;
  END IF;

  INSERT INTO public.payments (
    business_id, invoice_id, customer_id, amount, currency,
    payment_date, payment_method, reference_number, idempotency_key,
    status, notes, recorded_by, confirmed_at
  )
  VALUES (
    p_business_id, v_invoice.id, v_invoice.customer_id, p_amount, v_invoice.currency,
    COALESCE(p_payment_date, CURRENT_DATE), p_payment_method, p_reference_number, p_idempotency_key,
    'confirmed', p_notes, v_user_id, NOW()
  )
  RETURNING * INTO v_payment;

  v_receipt_number := public.generate_next_document_number(p_business_id, 'receipt');

  INSERT INTO public.receipts (
    business_id, payment_id, invoice_id, customer_id, receipt_number,
    amount, currency, payment_method, payment_reference, payment_date,
    customer_snapshot, business_snapshot
  )
  VALUES (
    p_business_id, v_payment.id, v_invoice.id, v_invoice.customer_id, v_receipt_number,
    v_payment.amount, v_payment.currency, v_payment.payment_method, v_payment.reference_number, v_payment.payment_date,
    v_invoice.customer_snapshot, v_invoice.business_snapshot
  )
  RETURNING * INTO v_receipt;

  v_new_paid := ROUND(v_invoice.amount_paid + p_amount, 2);
  v_new_balance := GREATEST(ROUND(v_invoice.total_amount - v_new_paid - v_invoice.amount_credited, 2), 0);
  v_new_status := CASE
    WHEN v_new_balance = 0 THEN 'paid'
    WHEN v_invoice.due_date < CURRENT_DATE THEN 'overdue'
    ELSE 'partially_paid'
  END;

  UPDATE public.invoices
  SET amount_paid = v_new_paid,
      balance_due = v_new_balance,
      status = v_new_status
  WHERE id = v_invoice.id;

  INSERT INTO public.notifications (business_id, type, title, message, entity_type, entity_id)
  VALUES (
    p_business_id,
    'payment_received',
    'Payment recorded',
    'Received ' || v_invoice.currency || ' ' || p_amount::TEXT || ' for invoice ' || v_invoice.invoice_number || ' (Receipt ' || v_receipt_number || ')',
    'invoice',
    v_invoice.id
  );

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id, v_user_id, 'payment.recorded', 'payment', v_payment.id,
    jsonb_build_object('invoice_id', v_invoice.id, 'amount', p_amount, 'receipt_number', v_receipt_number, 'method', p_payment_method)
  );

  RETURN jsonb_build_object('payment', row_to_json(v_payment), 'receipt', row_to_json(v_receipt), 'invoice_status', v_new_status, 'balance_due', v_new_balance);
END;
$$;

-- 5. Atomic Payment Refund
CREATE OR REPLACE FUNCTION public.refund_payment(
  p_business_id UUID,
  p_payment_id UUID,
  p_refund_amount NUMERIC(18,2),
  p_reason TEXT DEFAULT NULL
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_payment public.payments;
  v_invoice public.invoices;
  v_refundable NUMERIC(18,2);
  v_new_refunded NUMERIC(18,2);
  v_new_pay_status TEXT;
  v_new_inv_paid NUMERIC(18,2);
  v_new_inv_balance NUMERIC(18,2);
  v_new_inv_status TEXT;
BEGIN
  IF NOT public.has_business_permission(p_business_id, 'payments.refund') THEN
    RAISE EXCEPTION 'Insufficient permissions to refund payments';
  END IF;

  SELECT * INTO v_payment FROM public.payments
  WHERE id = p_payment_id AND business_id = p_business_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;

  v_refundable := ROUND(v_payment.amount - v_payment.refunded_amount, 2);
  IF p_refund_amount <= 0 OR p_refund_amount > v_refundable THEN
    RAISE EXCEPTION 'Invalid refund amount. Maximum refundable is %', v_refundable;
  END IF;

  v_new_refunded := ROUND(v_payment.refunded_amount + p_refund_amount, 2);
  v_new_pay_status := CASE WHEN v_new_refunded >= v_payment.amount THEN 'refunded' ELSE 'partially_refunded' END;

  UPDATE public.payments
  SET refunded_amount = v_new_refunded,
      status = v_new_pay_status,
      notes = COALESCE(notes || E'\n', '') || 'Refund (' || p_refund_amount || '): ' || COALESCE(p_reason, 'Refunded')
  WHERE id = v_payment.id
  RETURNING * INTO v_payment;

  SELECT * INTO v_invoice FROM public.invoices WHERE id = v_payment.invoice_id FOR UPDATE;
  v_new_inv_paid := GREATEST(ROUND(v_invoice.amount_paid - p_refund_amount, 2), 0);
  v_new_inv_balance := GREATEST(ROUND(v_invoice.total_amount - v_new_inv_paid - v_invoice.amount_credited, 2), 0);
  v_new_inv_status := CASE
    WHEN v_invoice.status = 'cancelled' THEN 'cancelled'
    WHEN v_new_inv_balance = 0 THEN 'paid'
    WHEN v_invoice.due_date < CURRENT_DATE THEN 'overdue'
    WHEN v_new_inv_paid > 0 THEN 'partially_paid'
    ELSE 'sent'
  END;

  UPDATE public.invoices
  SET amount_paid = v_new_inv_paid,
      balance_due = v_new_inv_balance,
      status = v_new_inv_status
  WHERE id = v_invoice.id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id, v_user_id, 'payment.refunded', 'payment', v_payment.id,
    jsonb_build_object('refund_amount', p_refund_amount, 'reason', p_reason, 'invoice_id', v_invoice.id)
  );

  RETURN v_payment;
END;
$$;

-- 6. Atomic Quotation -> Invoice Conversion (Prevents Duplicate Conversions)
CREATE OR REPLACE FUNCTION public.convert_quotation_to_invoice(
  p_business_id UUID,
  p_quotation_id UUID
)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_quote public.quotations;
  v_settings public.business_settings;
  v_invoice_number TEXT;
  v_invoice public.invoices;
BEGIN
  IF NOT public.has_business_permission(p_business_id, 'invoices.create') THEN
    RAISE EXCEPTION 'Insufficient permissions to convert quotation';
  END IF;

  SELECT * INTO v_quote FROM public.quotations
  WHERE id = p_quotation_id AND business_id = p_business_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation not found';
  END IF;

  IF v_quote.converted_invoice_id IS NOT NULL OR v_quote.status = 'converted' THEN
    RAISE EXCEPTION 'Quotation has already been converted to an invoice';
  END IF;

  IF v_quote.status IN ('rejected', 'expired') THEN
    RAISE EXCEPTION 'Cannot convert a % quotation', v_quote.status;
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE business_id = p_business_id;
  v_invoice_number := public.generate_next_document_number(p_business_id, 'invoice');

  INSERT INTO public.invoices (
    business_id, customer_id, quotation_id, invoice_number, status,
    issue_date, due_date, currency, subtotal, discount_type, discount_value,
    discount_total, tax_total, total_amount, amount_paid, amount_credited, balance_due,
    notes, terms, payment_instructions, template_style,
    customer_snapshot, business_snapshot, created_by
  )
  VALUES (
    p_business_id, v_quote.customer_id, v_quote.id, v_invoice_number, 'draft',
    CURRENT_DATE, CURRENT_DATE + COALESCE(v_settings.default_payment_terms_days, 14),
    v_quote.currency, v_quote.subtotal, v_quote.discount_type, v_quote.discount_value,
    v_quote.discount_total, v_quote.tax_total, v_quote.total_amount, 0, 0, v_quote.total_amount,
    v_quote.notes, v_quote.terms, v_settings.default_payment_instructions, v_quote.template_style,
    v_quote.customer_snapshot, v_quote.business_snapshot, v_user_id
  )
  RETURNING * INTO v_invoice;

  INSERT INTO public.invoice_items (
    invoice_id, business_id, product_id, description, quantity, unit,
    unit_price, discount_type, discount_value, tax_rate,
    line_subtotal, line_discount, line_tax, line_total, sort_order
  )
  SELECT
    v_invoice.id, business_id, product_id, description, quantity, unit,
    unit_price, discount_type, discount_value, tax_rate,
    line_subtotal, line_discount, line_tax, line_total, sort_order
  FROM public.quotation_items
  WHERE quotation_id = v_quote.id;

  UPDATE public.quotations
  SET status = 'converted', converted_invoice_id = v_invoice.id
  WHERE id = v_quote.id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id, v_user_id, 'quotation.converted', 'quotation', v_quote.id,
    jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number)
  );

  RETURN v_invoice;
END;
$$;

-- 7. Atomic Proforma -> Invoice Conversion
CREATE OR REPLACE FUNCTION public.convert_proforma_to_invoice(
  p_business_id UUID,
  p_proforma_id UUID
)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_proforma public.proforma_invoices;
  v_settings public.business_settings;
  v_invoice_number TEXT;
  v_invoice public.invoices;
BEGIN
  IF NOT public.has_business_permission(p_business_id, 'invoices.create') THEN
    RAISE EXCEPTION 'Insufficient permissions to convert proforma invoice';
  END IF;

  SELECT * INTO v_proforma FROM public.proforma_invoices
  WHERE id = p_proforma_id AND business_id = p_business_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proforma invoice not found';
  END IF;

  IF v_proforma.converted_invoice_id IS NOT NULL OR v_proforma.status = 'converted' THEN
    RAISE EXCEPTION 'Proforma invoice has already been converted';
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE business_id = p_business_id;
  v_invoice_number := public.generate_next_document_number(p_business_id, 'invoice');

  INSERT INTO public.invoices (
    business_id, customer_id, proforma_id, invoice_number, status,
    issue_date, due_date, currency, subtotal, discount_total, tax_total,
    total_amount, amount_paid, amount_credited, balance_due,
    notes, terms, payment_instructions, customer_snapshot, business_snapshot, created_by
  )
  VALUES (
    p_business_id, v_proforma.customer_id, v_proforma.id, v_invoice_number, 'draft',
    CURRENT_DATE, CURRENT_DATE + COALESCE(v_settings.default_payment_terms_days, 14),
    v_proforma.currency, v_proforma.subtotal, v_proforma.discount_total, v_proforma.tax_total,
    v_proforma.total_amount, 0, 0, v_proforma.total_amount,
    v_proforma.notes, v_proforma.terms, v_proforma.payment_instructions,
    v_proforma.customer_snapshot, v_proforma.business_snapshot, v_user_id
  )
  RETURNING * INTO v_invoice;

  INSERT INTO public.invoice_items (
    invoice_id, business_id, product_id, description, quantity, unit,
    unit_price, discount_type, discount_value, tax_rate,
    line_subtotal, line_discount, line_tax, line_total, sort_order
  )
  SELECT
    v_invoice.id, business_id, product_id, description, quantity, unit,
    unit_price, discount_type, discount_value, tax_rate,
    line_subtotal, line_discount, line_tax, line_total, sort_order
  FROM public.proforma_items
  WHERE proforma_id = v_proforma.id;

  UPDATE public.proforma_invoices
  SET status = 'converted', converted_invoice_id = v_invoice.id
  WHERE id = v_proforma.id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id, v_user_id, 'proforma.converted', 'proforma', v_proforma.id,
    jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number)
  );

  RETURN v_invoice;
END;
$$;

-- 8. Apply Credit Note to Invoice (Preserves Original Invoice Audit Trail)
CREATE OR REPLACE FUNCTION public.apply_credit_note(
  p_business_id UUID,
  p_credit_note_id UUID
)
RETURNS public.credit_notes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_cn public.credit_notes;
  v_invoice public.invoices;
  v_new_credited NUMERIC(18,2);
  v_new_balance NUMERIC(18,2);
  v_new_status TEXT;
BEGIN
  IF NOT public.has_business_permission(p_business_id, 'credit_notes.manage') THEN
    RAISE EXCEPTION 'Insufficient permissions to apply credit notes';
  END IF;

  SELECT * INTO v_cn FROM public.credit_notes
  WHERE id = p_credit_note_id AND business_id = p_business_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Credit note not found';
  END IF;

  IF v_cn.status = 'applied' THEN
    RAISE EXCEPTION 'Credit note already applied';
  END IF;

  SELECT * INTO v_invoice FROM public.invoices
  WHERE id = v_cn.invoice_id AND business_id = p_business_id FOR UPDATE;

  v_new_credited := ROUND(v_invoice.amount_credited + v_cn.total_amount, 2);
  v_new_balance := GREATEST(ROUND(v_invoice.total_amount - v_invoice.amount_paid - v_new_credited, 2), 0);
  v_new_status := CASE
    WHEN v_new_balance = 0 THEN 'paid'
    ELSE v_invoice.status
  END;

  UPDATE public.invoices
  SET amount_credited = v_new_credited,
      balance_due = v_new_balance,
      status = v_new_status
  WHERE id = v_invoice.id;

  UPDATE public.credit_notes SET status = 'applied' WHERE id = v_cn.id RETURNING * INTO v_cn;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id, v_user_id, 'credit_note.applied', 'credit_note', v_cn.id,
    jsonb_build_object('invoice_id', v_invoice.id, 'amount', v_cn.total_amount)
  );

  RETURN v_cn;
END;
$$;

-- 9. Refresh Overdue Invoices for a Business
CREATE OR REPLACE FUNCTION public.refresh_overdue_invoices(p_business_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized tenant access';
  END IF;

  UPDATE public.invoices
  SET status = 'overdue'
  WHERE business_id = p_business_id
    AND status IN ('sent', 'partially_paid')
    AND balance_due > 0
    AND due_date < CURRENT_DATE;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- 10. Public Quotation Approval via Secure Token
CREATE OR REPLACE FUNCTION public.respond_to_public_quotation(
  p_token TEXT,
  p_decision TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quote public.quotations;
BEGIN
  IF p_decision NOT IN ('accepted', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision';
  END IF;

  SELECT * INTO v_quote FROM public.quotations WHERE public_token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation not found';
  END IF;

  IF v_quote.status NOT IN ('sent', 'draft') THEN
    RAISE EXCEPTION 'Quotation cannot be updated in status %', v_quote.status;
  END IF;

  IF v_quote.expiry_date < CURRENT_DATE THEN
    UPDATE public.quotations SET status = 'expired' WHERE id = v_quote.id;
    RAISE EXCEPTION 'This quotation has expired';
  END IF;

  UPDATE public.quotations
  SET status = p_decision,
      accepted_at = CASE WHEN p_decision = 'accepted' THEN NOW() ELSE NULL END,
      rejected_at = CASE WHEN p_decision = 'rejected' THEN NOW() ELSE NULL END,
      rejection_reason = CASE WHEN p_decision = 'rejected' THEN p_reason ELSE NULL END
  WHERE id = v_quote.id
  RETURNING * INTO v_quote;

  INSERT INTO public.notifications (business_id, type, title, message, entity_type, entity_id)
  VALUES (
    v_quote.business_id,
    'quotation_' || p_decision,
    'Quotation ' || p_decision,
    'Customer ' || p_decision || ' quotation ' || v_quote.quotation_number,
    'quotation',
    v_quote.id
  );

  RETURN jsonb_build_object('status', v_quote.status, 'quotation_number', v_quote.quotation_number);
END;
$$;


-- ============================================================================
-- Mac-Invoice â€” Migration 0004: Default RBAC Seed & Configurable SaaS Plans
-- Prices and limits are database-driven and editable from Super-Admin UI.
-- ============================================================================

INSERT INTO public.roles (key, name, description) VALUES
  ('owner', 'Business Owner', 'Complete business account, team, settings, and subscription control.'),
  ('admin', 'Administrator', 'Manage operations, customers, documents, reports, and staff.'),
  ('accountant', 'Accountant', 'Manage invoices, payments, credit notes, expenses, and financial reports.'),
  ('sales', 'Sales Staff', 'Manage customers, quotations, proformas, and invoices.'),
  ('viewer', 'Viewer', 'Read-only access to authorized business information.')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.permissions (key, category, description) VALUES
  ('dashboard.view', 'dashboard', 'View business dashboard'),
  ('customers.view', 'customers', 'View customers'),
  ('customers.manage', 'customers', 'Create, edit, archive customers'),
  ('products.view', 'products', 'View products and services'),
  ('products.manage', 'products', 'Create, edit, archive products and services'),
  ('invoices.view', 'invoices', 'View invoices'),
  ('invoices.create', 'invoices', 'Create draft invoices'),
  ('invoices.edit', 'invoices', 'Edit invoices'),
  ('invoices.issue', 'invoices', 'Issue and send invoices'),
  ('invoices.cancel', 'invoices', 'Cancel or delete draft invoices'),
  ('quotations.view', 'quotations', 'View quotations'),
  ('quotations.manage', 'quotations', 'Create, edit, send, convert quotations'),
  ('proformas.view', 'proformas', 'View proforma invoices'),
  ('proformas.manage', 'proformas', 'Create, edit, convert proforma invoices'),
  ('payments.view', 'payments', 'View payments'),
  ('payments.record', 'payments', 'Record invoice payments'),
  ('payments.refund', 'payments', 'Process payment refunds'),
  ('receipts.view', 'receipts', 'View payment receipts'),
  ('credit_notes.view', 'credit_notes', 'View credit notes'),
  ('credit_notes.manage', 'credit_notes', 'Issue and apply credit notes'),
  ('delivery_notes.view', 'delivery_notes', 'View delivery notes'),
  ('delivery_notes.manage', 'delivery_notes', 'Create and update delivery notes'),
  ('expenses.view', 'expenses', 'View operating expenses'),
  ('expenses.manage', 'expenses', 'Create and edit expenses'),
  ('reports.view', 'reports', 'View financial reports'),
  ('reports.export', 'reports', 'Export reports to CSV/PDF'),
  ('ai.use', 'ai', 'Use Mac-Invoice AI assistant'),
  ('team.view', 'team', 'View team members'),
  ('team.manage', 'team', 'Invite, update, suspend team members'),
  ('settings.view', 'settings', 'View business settings'),
  ('settings.manage', 'settings', 'Modify business settings and templates'),
  ('subscription.view', 'subscription', 'View subscription status'),
  ('subscription.manage', 'subscription', 'Change plans and manage billing'),
  ('audit.view', 'audit', 'View business audit trail')
ON CONFLICT (key) DO NOTHING;

-- Owner gets every permission
INSERT INTO public.role_permissions (role_key, permission_key)
SELECT 'owner', key FROM public.permissions
ON CONFLICT DO NOTHING;

-- Admin gets everything except subscription.manage
INSERT INTO public.role_permissions (role_key, permission_key)
SELECT 'admin', key FROM public.permissions WHERE key <> 'subscription.manage'
ON CONFLICT DO NOTHING;

-- Accountant permissions
INSERT INTO public.role_permissions (role_key, permission_key)
SELECT 'accountant', key FROM public.permissions
WHERE key IN (
  'dashboard.view', 'customers.view', 'products.view',
  'invoices.view', 'invoices.create', 'invoices.edit', 'invoices.issue', 'invoices.cancel',
  'quotations.view', 'proformas.view',
  'payments.view', 'payments.record', 'payments.refund', 'receipts.view',
  'credit_notes.view', 'credit_notes.manage', 'delivery_notes.view',
  'expenses.view', 'expenses.manage', 'reports.view', 'reports.export',
  'ai.use', 'audit.view'
)
ON CONFLICT DO NOTHING;

-- Sales permissions
INSERT INTO public.role_permissions (role_key, permission_key)
SELECT 'sales', key FROM public.permissions
WHERE key IN (
  'dashboard.view', 'customers.view', 'customers.manage', 'products.view',
  'invoices.view', 'invoices.create', 'invoices.edit', 'invoices.issue',
  'quotations.view', 'quotations.manage', 'proformas.view', 'proformas.manage',
  'delivery_notes.view', 'delivery_notes.manage', 'receipts.view', 'ai.use'
)
ON CONFLICT DO NOTHING;

-- Viewer permissions
INSERT INTO public.role_permissions (role_key, permission_key)
SELECT 'viewer', key FROM public.permissions
WHERE key IN (
  'dashboard.view', 'customers.view', 'products.view', 'invoices.view',
  'quotations.view', 'proformas.view', 'payments.view', 'receipts.view',
  'credit_notes.view', 'delivery_notes.view', 'expenses.view', 'reports.view'
)
ON CONFLICT DO NOTHING;

-- Single All-Inclusive SaaS Plan (TZS â€” configurable via Super-Admin Dashboard)
-- Monthly: TZS 25,000 | 6 Months: TZS 150,000 | 12 Months: TZS 300,000
INSERT INTO public.subscription_plans (
  code, name, description, currency, monthly_price, semi_annual_price, annual_price, trial_days,
  max_invoices_per_month, max_users, max_customers, max_ai_queries_per_month,
  storage_limit_mb, features, is_active, sort_order
) VALUES
  (
    'unlimited',
    'Mac-Invoice Unlimited',
    'One simple price for every feature â€” unlimited invoices, customers, team members, documents, reports, and Mac-Invoice AI.',
    'TZS', 25000, 150000, 300000, 14,
    NULL, NULL, NULL, NULL,
    51200,
    '{"pdf_templates": true, "quotations": true, "proformas": true, "credit_notes": true, "delivery_notes": true, "reports_export": true, "sms_reminders": true, "whatsapp": true, "ai_assistant": true, "priority_support": true}'::jsonb,
    TRUE, 1
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  monthly_price = EXCLUDED.monthly_price,
  semi_annual_price = EXCLUDED.semi_annual_price,
  annual_price = EXCLUDED.annual_price,
  max_invoices_per_month = NULL,
  max_users = NULL,
  max_customers = NULL,
  max_ai_queries_per_month = NULL,
  features = EXCLUDED.features,
  is_active = TRUE;



-- Create public storage bucket for business logos & attachments
INSERT INTO storage.buckets (id, name, public) VALUES ('business-assets', 'business-assets', TRUE) ON CONFLICT (id) DO NOTHING;

