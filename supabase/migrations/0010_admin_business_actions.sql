-- ============================================================================
-- Mac-Invoice — Migration 0010: Super-Admin Direct Business Approve & Delete
-- ============================================================================

-- 1. Super-Admin RPC: Approve & Activate a business + its subscription directly
CREATE OR REPLACE FUNCTION public.admin_approve_business(
  p_business_id UUID
)
RETURNS public.businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_biz public.businesses;
  v_sub public.subscriptions;
  v_months INTEGER := 1;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super-Admin privileges required';
  END IF;

  SELECT * INTO v_biz FROM public.businesses WHERE id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business not found';
  END IF;

  -- Ensure business is active (not suspended)
  UPDATE public.businesses
  SET is_suspended = FALSE,
      suspension_reason = NULL
  WHERE id = p_business_id
  RETURNING * INTO v_biz;

  -- Activate subscription according to selected billing cycle
  SELECT * INTO v_sub FROM public.subscriptions WHERE business_id = p_business_id FOR UPDATE;
  IF FOUND THEN
    v_months := CASE
      WHEN v_sub.billing_cycle = 'annual' THEN 12
      WHEN v_sub.billing_cycle = 'semi_annual' THEN 6
      ELSE 1
    END;

    UPDATE public.subscriptions
    SET status = 'active',
        current_period_start = NOW(),
        current_period_end = NOW() + (v_months || ' months')::INTERVAL,
        cancelled_at = NULL
    WHERE id = v_sub.id;
  END IF;

  -- Confirm any pending payment transactions for this business
  UPDATE public.payment_transactions
  SET status = 'confirmed',
      verified_at = NOW(),
      metadata = metadata || jsonb_build_object('verified_by', v_admin_id)
  WHERE business_id = p_business_id AND status = 'pending';

  INSERT INTO public.notifications (business_id, type, title, message, entity_type, entity_id)
  VALUES (
    p_business_id,
    'business_approved',
    'Business Account Approved',
    'Your Mac-Invoice Unlimited workspace has been approved and activated by MacTech Digital.',
    'business',
    p_business_id
  );

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id,
    v_admin_id,
    'admin.business_approved',
    'business',
    p_business_id,
    jsonb_build_object('business_name', v_biz.name, 'months_activated', v_months)
  );

  RETURN v_biz;
END;
$$;

-- 2. Super-Admin RPC: Permanently delete a business and all its tenant records atomically
CREATE OR REPLACE FUNCTION public.admin_delete_business(
  p_business_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_biz public.businesses;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super-Admin privileges required';
  END IF;

  SELECT * INTO v_biz FROM public.businesses WHERE id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business not found';
  END IF;

  -- Write platform-level immutable audit log BEFORE deleting business
  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    NULL,
    v_admin_id,
    'admin.business_deleted',
    'business',
    p_business_id,
    jsonb_build_object('deleted_business_name', v_biz.name, 'deleted_business_slug', v_biz.slug, 'reason', p_reason)
  );

  -- Delete dependent rows in strict FK order (handles ON DELETE RESTRICT constraints cleanly)
  DELETE FROM public.receipts WHERE business_id = p_business_id;
  DELETE FROM public.payments WHERE business_id = p_business_id;
  DELETE FROM public.credit_note_items WHERE business_id = p_business_id;
  DELETE FROM public.credit_notes WHERE business_id = p_business_id;
  DELETE FROM public.delivery_notes WHERE business_id = p_business_id;
  DELETE FROM public.invoice_items WHERE business_id = p_business_id;
  DELETE FROM public.invoices WHERE business_id = p_business_id;
  DELETE FROM public.proforma_items WHERE business_id = p_business_id;
  DELETE FROM public.proforma_invoices WHERE business_id = p_business_id;
  DELETE FROM public.quotation_items WHERE business_id = p_business_id;
  DELETE FROM public.quotations WHERE business_id = p_business_id;
  DELETE FROM public.expenses WHERE business_id = p_business_id;
  DELETE FROM public.expense_categories WHERE business_id = p_business_id;
  DELETE FROM public.products WHERE business_id = p_business_id;
  DELETE FROM public.product_categories WHERE business_id = p_business_id;
  DELETE FROM public.customers WHERE business_id = p_business_id;
  DELETE FROM public.payment_transactions WHERE business_id = p_business_id;
  DELETE FROM public.subscriptions WHERE business_id = p_business_id;
  DELETE FROM public.businesses WHERE id = p_business_id;

  RETURN jsonb_build_object('deleted', TRUE, 'id', p_business_id, 'name', v_biz.name);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_approve_business(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_business(UUID, TEXT) TO authenticated;
