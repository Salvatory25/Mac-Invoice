# Mac-Invoice — Database Schema & Migrations

All migrations are incremental, deterministic, and located in `supabase/migrations/`:

1. **`0001_initial_schema.sql`** — 37 PostgreSQL tables, UUID primary keys, `NUMERIC(18,2)` financial types, check constraints, unique constraints, indexes, and `updated_at` triggers.
2. **`0002_rls_and_security.sql`** — RBAC/tenant helper functions (`is_super_admin`, `is_business_member`, `get_business_role`, `has_business_permission`) and Row Level Security policies on every table.
3. **`0003_financial_rpcs_and_triggers.sql`** — Atomic PostgreSQL RPCs:
   - `create_business_with_owner`
   - `generate_next_document_number`
   - `check_subscription_entitlement`
   - `record_invoice_payment` (validates state, idempotency, creates unique receipt, updates balance & status, notifies, logs audit)
   - `refund_payment`
   - `convert_quotation_to_invoice` (prevents duplicate conversion via `FOR UPDATE` + unique `converted_invoice_id`)
   - `convert_proforma_to_invoice`
   - `apply_credit_note`
   - `refresh_overdue_invoices`
   - `respond_to_public_quotation`
4. **`0004_seed_defaults.sql`** — Seeds the 5 roles (`owner`, `admin`, `accountant`, `sales`, `viewer`), 34 fine-grained permissions, role-permission mappings, and 5 database-driven SaaS plans (`free`, `starter`, `professional`, `business`, `enterprise` in TZS).

## Core Table Groups

- **Identity & Tenancy:** `profiles`, `businesses`, `business_memberships`, `roles`, `permissions`, `role_permissions`, `invitations`, `business_settings`, `document_templates`
- **CRM & Catalogue:** `customers`, `product_categories`, `products`
- **Business Documents:** `invoices`, `invoice_items`, `quotations`, `quotation_items`, `proforma_invoices`, `proforma_items`, `credit_notes`, `credit_note_items`, `delivery_notes`
- **Financial Ledger:** `payments`, `receipts`, `expenses`, `expense_categories`
- **Communications & Alerts:** `notifications`, `notification_preferences`, `communication_logs`
- **SaaS Billing & Admin:** `subscription_plans`, `subscription_entitlements`, `subscriptions`, `payment_transactions`, `support_tickets`, `support_replies`, `support_access_grants`, `audit_logs`, `ai_usage`
