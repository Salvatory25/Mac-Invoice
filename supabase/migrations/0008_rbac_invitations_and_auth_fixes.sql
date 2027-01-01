-- ============================================================================
-- Mac-Invoice — Migration 0008: Automatic Invitation Acceptance & Auth Fixes
-- Ensures invited employees automatically join their assigned business & role
-- on registration or login, and prevents duplicate reference constraint crashes.
-- ============================================================================

-- 1. RPC: Accept any pending invitations for the currently authenticated user
CREATE OR REPLACE FUNCTION public.accept_pending_invitations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_email TEXT;
  v_inv RECORD;
  v_count INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN 0;
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RETURN 0;
  END IF;

  -- Ensure profile exists
  INSERT INTO public.profiles (id, email)
  VALUES (v_user_id, v_email)
  ON CONFLICT (id) DO NOTHING;

  FOR v_inv IN
    SELECT *
    FROM public.invitations
    WHERE LOWER(email) = LOWER(v_email)
      AND status = 'pending'
      AND expires_at > NOW()
    FOR UPDATE
  LOOP
    INSERT INTO public.business_memberships (business_id, user_id, role, status, invited_by)
    VALUES (v_inv.business_id, v_user_id, v_inv.role, 'active', v_inv.invited_by)
    ON CONFLICT (business_id, user_id) DO UPDATE
      SET role = EXCLUDED.role,
          status = 'active';

    UPDATE public.invitations
    SET status = 'accepted'
    WHERE id = v_inv.id;

    INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      v_inv.business_id,
      v_user_id,
      'team.invitation_accepted',
      'invitation',
      v_inv.id,
      jsonb_build_object('email', v_email, 'role', v_inv.role)
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- 2. Enhance handle_new_user() trigger so new signups automatically create profile
--    AND accept any pending team invitations immediately.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv RECORD;
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;

  FOR v_inv IN
    SELECT *
    FROM public.invitations
    WHERE LOWER(email) = LOWER(NEW.email)
      AND status = 'pending'
      AND expires_at > NOW()
  LOOP
    INSERT INTO public.business_memberships (business_id, user_id, role, status, invited_by)
    VALUES (v_inv.business_id, NEW.id, v_inv.role, 'active', v_inv.invited_by)
    ON CONFLICT (business_id, user_id) DO NOTHING;

    UPDATE public.invitations SET status = 'accepted' WHERE id = v_inv.id;
  END LOOP;

  RETURN NEW;
END;
$$;
