-- ============================================================================
-- Mac-Invoice — Migration 0004: Default RBAC Seed & Configurable SaaS Plans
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

-- Single All-Inclusive SaaS Plan (TZS — configurable via Super-Admin Dashboard)
-- Monthly: TZS 25,000 | 6 Months: TZS 150,000 | 12 Months: TZS 300,000
INSERT INTO public.subscription_plans (
  code, name, description, currency, monthly_price, semi_annual_price, annual_price, trial_days,
  max_invoices_per_month, max_users, max_customers, max_ai_queries_per_month,
  storage_limit_mb, features, is_active, sort_order
) VALUES
  (
    'unlimited',
    'Mac-Invoice Unlimited',
    'One simple price for every feature — unlimited invoices, customers, team members, documents, reports, and Mac-Invoice AI.',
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
