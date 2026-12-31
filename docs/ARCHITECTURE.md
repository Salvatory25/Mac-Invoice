# Mac-Invoice — System Architecture

**Owner:** MacTech Digital  
**Product:** Mac-Invoice (Multi-Tenant SaaS Invoicing & Business Financial Management Platform)

---

## 1. High-Level Architecture

```
Browser (React 18 + TypeScript + Vite + Tailwind CSS)
  ├── Public Marketing Website (/, /features, /pricing, /about, /contact, /faq, /terms, /privacy)
  ├── Public Client Quotation Approval (/quote/:token)
  ├── Auth & Onboarding (/login, /register, /forgot-password, /reset-password, /onboarding)
  ├── Multi-Tenant Business App (/app/* — RBAC protected, Business Switcher, EN/SW)
  └── Super-Admin Console (/admin/* — Server-verified is_super_admin)
        │
        ▼ (HTTPS + Supabase Auth JWT — anon key only, NEVER service-role key)
Supabase Platform
  ├── Supabase Auth (Email/Password, Verification, Recovery, Sessions)
  ├── PostgreSQL 15+ (35+ normalized tables, NUMERIC financial precision, RLS on every table)
  ├── Transactional RPCs (Atomic numbering, payments + receipts, refunds, conversions, entitlements)
  ├── Supabase Storage (`business-assets` bucket for logos & attachments)
  └── Supabase Edge Functions (Deno)
        ├── send-email (Resend transactional email adapter)
        ├── send-sms (Provider-agnostic Tanzania SMS adapter: Beem / NextSMS / Africa's Talking)
        ├── payment-webhook (HMAC-SHA256 verified callback & idempotent settlement)
        └── mac-invoice-ai (Deterministic tenant-scoped SQL + optional Gemini API synthesis in EN/SW)
```

## 2. Multi-Tenant Design

- Shared database, shared schema, strict tenant isolation via `business_id` foreign keys on every tenant-owned table.
- Every query is protected by PostgreSQL Row Level Security (`public.is_business_member(business_id)` and `public.has_business_permission(business_id, permission_key)`).
- Users may belong to multiple businesses (`business_memberships`) and switch active workspaces seamlessly.
- Issued financial documents store immutable JSONB snapshots (`customer_snapshot`, `business_snapshot`) so profile edits never silently alter historical invoices or receipts.

## 3. Financial Precision & Integrity

- Frontend calculations use `decimal.js` (`src/lib/money.ts`) with `ROUND_HALF_UP` — zero JavaScript floating-point arithmetic.
- Database financial columns use `NUMERIC(18,2)` (and `NUMERIC(18,4)` for quantities).
- Concurrency-safe document numbering uses `SELECT ... FOR UPDATE` row locks inside `generate_next_document_number`.
- Multi-currency reporting never combines different currencies into one total without explicit currency filtering.
