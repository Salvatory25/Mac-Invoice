-- ============================================================================
-- Mac-Invoice — Migration 0007: Onboarding Billing & Super-Admin Verification
-- ============================================================================

-- 1. Allow 'pending_verification' on subscriptions.status
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_status_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('pending_verification', 'trialing', 'active', 'past_due', 'grace_period', 'expired', 'cancelled'));

-- 2. RPC: Submit billing payment proof during onboarding (or renewal)
CREATE OR REPLACE FUNCTION public.submit_onboarding_payment(
  p_business_id UUID,
  p_billing_cycle TEXT,
  p_payment_method TEXT,
  p_reference_number TEXT,
  p_payer_phone TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.payment_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_sub public.subscriptions;
  v_plan public.subscription_plans;
  v_amount NUMERIC(18,2);
  v_tx public.payment_transactions;
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized tenant access';
  END IF;

  IF p_billing_cycle NOT IN ('monthly', 'semi_annual', 'annual') THEN
    RAISE EXCEPTION 'Invalid billing cycle: %', p_billing_cycle;
  END IF;

  IF NULLIF(TRIM(p_reference_number), '') IS NULL THEN
    RAISE EXCEPTION 'Payment reference / transaction ID is required';
  END IF;

  SELECT * INTO v_sub FROM public.subscriptions WHERE business_id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription record not found for business';
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_sub.plan_id;

  v_amount := CASE
    WHEN p_billing_cycle = 'monthly' THEN v_plan.monthly_price
    WHEN p_billing_cycle = 'semi_annual' THEN COALESCE(NULLIF(v_plan.semi_annual_price, 0), v_plan.monthly_price * 6)
    ELSE COALESCE(NULLIF(v_plan.annual_price, 0), v_plan.monthly_price * 12)
  END;

  INSERT INTO public.payment_transactions (
    business_id,
    subscription_id,
    provider,
    provider_reference,
    amount,
    currency,
    status,
    metadata
  )
  VALUES (
    p_business_id,
    v_sub.id,
    COALESCE(NULLIF(p_payment_method, ''), 'mobile_money'),
    TRIM(p_reference_number),
    v_amount,
    v_plan.currency,
    'pending',
    jsonb_build_object(
      'billing_cycle', p_billing_cycle,
      'payment_method', p_payment_method,
      'payer_phone', p_payer_phone,
      'notes', p_notes,
      'submitted_by', v_user_id
    )
  )
  RETURNING * INTO v_tx;

  UPDATE public.subscriptions
  SET status = 'pending_verification',
      billing_cycle = p_billing_cycle
  WHERE id = v_sub.id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id,
    v_user_id,
    'billing.payment_submitted',
    'payment_transaction',
    v_tx.id,
    jsonb_build_object('reference', TRIM(p_reference_number), 'amount', v_amount, 'cycle', p_billing_cycle)
  );

  RETURN v_tx;
END;
$$;

-- 3. Super-Admin RPC: Approve or Reject a submitted billing payment
CREATE OR REPLACE FUNCTION public.admin_verify_payment(
  p_transaction_id UUID,
  p_approve BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.payment_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_tx public.payment_transactions;
  v_cycle TEXT;
  v_months INTEGER;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super-Admin privileges required';
  END IF;

  SELECT * INTO v_tx FROM public.payment_transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment transaction not found';
  END IF;

  v_cycle := COALESCE(v_tx.metadata ->> 'billing_cycle', 'monthly');
  v_months := CASE
    WHEN v_cycle = 'annual' THEN 12
    WHEN v_cycle = 'semi_annual' THEN 6
    ELSE 1
  END;

  IF p_approve THEN
    UPDATE public.payment_transactions
    SET status = 'confirmed',
        verified_at = NOW(),
        metadata = metadata || jsonb_build_object('verified_by', v_admin_id)
    WHERE id = v_tx.id
    RETURNING * INTO v_tx;

    UPDATE public.subscriptions
    SET status = 'active',
        billing_cycle = v_cycle,
        current_period_start = NOW(),
        current_period_end = NOW() + (v_months || ' months')::INTERVAL
    WHERE id = v_tx.subscription_id;

    INSERT INTO public.notifications (business_id, type, title, message, entity_type, entity_id)
    VALUES (
      v_tx.business_id,
      'subscription_activated',
      'Subscription Verified & Active',
      'Your payment (' || v_tx.currency || ' ' || v_tx.amount::TEXT || ') has been verified by MacTech Digital. Your Unlimited workspace is now active.',
      'subscription',
      v_tx.subscription_id
    );
  ELSE
    UPDATE public.payment_transactions
    SET status = 'failed',
        metadata = metadata || jsonb_build_object('rejected_by', v_admin_id, 'rejection_reason', COALESCE(p_reason, 'Rejected by admin'))
    WHERE id = v_tx.id
    RETURNING * INTO v_tx;
  END IF;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_tx.business_id,
    v_admin_id,
    CASE WHEN p_approve THEN 'admin.payment_approved' ELSE 'admin.payment_rejected' END,
    'payment_transaction',
    v_tx.id,
    jsonb_build_object('amount', v_tx.amount, 'reference', v_tx.provider_reference, 'reason', p_reason)
  );

  RETURN v_tx;
END;
$$;
