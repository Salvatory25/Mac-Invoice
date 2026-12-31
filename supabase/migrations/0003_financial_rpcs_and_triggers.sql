-- ============================================================================
-- Mac-Invoice — Migration 0003: Transactional Financial RPCs & Enforcement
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
