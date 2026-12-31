# Mac-Invoice — Security Architecture & Audit Checklist

## 1. Multi-Tenant Isolation
- **Row Level Security (RLS)** is enabled on all 37 tables in `0002_rls_and_security.sql`.
- Frontend filtering is never relied upon for security; every `SELECT`, `INSERT`, `UPDATE`, and `DELETE` is validated against `auth.uid()`, active `business_memberships`, non-suspended `businesses`, and `role_permissions`.
- Cross-tenant queries return 0 rows or fail with permission denied.

## 2. Privilege Escalation & Super-Admin Separation
- `profiles_update_own` explicitly blocks clients from toggling `is_super_admin`.
- Super-admins manage platform tables (`businesses` suspension, `subscription_plans`, `subscriptions`, `support_tickets`, `audit_logs`), and **do NOT** have automatic RLS read access to private tenant `invoices`, `payments`, `customers`, or `expenses`.
- Exceptional technical support access is modeled through time-limited, owner-approved `support_access_grants` with full audit logging.

## 3. Financial Integrity & Anti-Fraud Controls
- **No Service-Role Key in Frontend:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist in client bundles.
- **Payment Idempotency:** `payments(business_id, idempotency_key)` prevents duplicate payment entries.
- **Webhook Verification:** `supabase/functions/payment-webhook` verifies constant-time HMAC-SHA256 signatures before recording confirmed gateway settlements. Payment initiation never marks an invoice paid.
- **Immutable Audit Trail:** Issued invoices cannot be edited directly; adjustments require Credit Notes or audited cancellations.

## 4. Verification Protocol (Multi-Tenant Test)
Before live launch, run the following isolation test against your Supabase instance:
1. Register User A -> Create Business A -> Create Customer A & Invoice A.
2. Register User B -> Create Business B.
3. Attempt to query `invoices` with Business A's `id` using User B's JWT -> Must return `[]`.
4. Attempt to call `record_invoice_payment` for Invoice A using User B's JWT -> Must raise `Insufficient permissions` / `Unauthorized`.
5. Assign User C as `viewer` in Business A -> Attempt `INSERT` into `invoices` -> Must fail RLS policy.
