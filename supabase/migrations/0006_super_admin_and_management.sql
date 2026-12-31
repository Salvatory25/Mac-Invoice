-- ============================================================================
-- Mac-Invoice — Migration 0006: Super-Admin Provisioning & Subscription Controls
-- ============================================================================

-- 1. Backfill any auth.users created before migration 0001 into public.profiles
INSERT INTO public.profiles (id, email, full_name)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data ->> 'full_name', '')
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- 2. Grant Super-Admin role to platform owner
UPDATE public.profiles
SET is_super_admin = TRUE
WHERE LOWER(email) = LOWER('salvatorymachesha1@gmail.com');

-- 3. Super-Admin RPC: Manage any business subscription (activate, extend, trial, expire, cancel)
CREATE OR REPLACE FUNCTION public.admin_update_subscription(
  p_subscription_id UUID,
  p_status TEXT,
  p_billing_cycle TEXT DEFAULT NULL,
  p_extend_months INTEGER DEFAULT 0
)
RETURNS public.subscriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_sub public.subscriptions;
  v_new_end TIMESTAMPTZ;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Super-Admin privileges required';
  END IF;

  IF p_status NOT IN ('trialing', 'active', 'past_due', 'grace_period', 'expired', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid subscription status: %', p_status;
  END IF;

  SELECT * INTO v_sub FROM public.subscriptions WHERE id = p_subscription_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  v_new_end := CASE
    WHEN COALESCE(p_extend_months, 0) > 0 THEN
      GREATEST(v_sub.current_period_end, NOW()) + (p_extend_months || ' months')::INTERVAL
    ELSE
      v_sub.current_period_end
  END;

  UPDATE public.subscriptions
  SET status = p_status,
      billing_cycle = COALESCE(NULLIF(p_billing_cycle, ''), billing_cycle),
      current_period_end = v_new_end,
      cancelled_at = CASE WHEN p_status = 'cancelled' THEN NOW() ELSE NULL END
  WHERE id = p_subscription_id
  RETURNING * INTO v_sub;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_sub.business_id,
    v_admin_id,
    'admin.subscription_updated',
    'subscription',
    v_sub.id,
    jsonb_build_object(
      'status', p_status,
      'billing_cycle', v_sub.billing_cycle,
      'extend_months', p_extend_months,
      'current_period_end', v_sub.current_period_end
    )
  );

  RETURN v_sub;
END;
$$;
