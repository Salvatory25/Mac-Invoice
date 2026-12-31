-- ============================================================================
-- Mac-Invoice — Migration 0002: Multi-Tenant Row Level Security & RBAC Helpers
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

-- INVOICES & ITEMS (Strictly tenant-isolated — NO automatic super-admin access to private tenant financials)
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
