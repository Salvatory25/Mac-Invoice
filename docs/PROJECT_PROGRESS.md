# Mac-Invoice — Project Progress Log

**Company:** MacTech Digital  
**Product:** Mac-Invoice (Multi-Tenant SaaS Invoicing & Business Financial Management Platform)  
**Status:** All 13 Development Phases Implemented & Verified Locally (Pending External Cloud Credentials for Live Deployment)

---

## Completed Phases

- [x] **Phase 1 — Project Foundation** (React 18, TypeScript, Vite, Tailwind CSS, Deep Navy design system, `decimal.js` financial engine, RBAC matrix, EN/SW i18n, Supabase client, Git repository)
- [x] **Phase 2 — Database and Backend** (4 PostgreSQL migrations: 37 normalized tables, RLS on every table, 10 transactional RPCs, seed roles/permissions/plans)
- [x] **Phase 3 — Authentication and Onboarding** (Register, Login, Forgot/Reset Password, 3-step Tanzania-first Business Onboarding Wizard, Multi-Business Switcher, Protected & Permission-guarded Routes)
- [x] **Phase 4 — Core Business Management** (Real-time Dashboard with Recharts & date/currency filters, Customers CRM & Statements, Products & Services Catalogue + Categories, Business Settings & Logo Upload)
- [x] **Phase 5 — Document Management** (Invoices create/edit/issue/duplicate/cancel, Quotations + Public Approval Link + Atomic Conversion, Proforma Invoices + Conversion, Automatic Official Receipts, Credit Notes, Delivery Notes, Multi-template jsPDF Vector PDF Engine)
- [x] **Phase 6 — Financial Management** (Full/Partial Payments, Mobile Money/Bank/Cash methods, Refunds with audit trail, Operating Expenses + Categories separated from customer payments)
- [x] **Phase 7 — Communication and Automation** (Resend Email Edge Function, Beem/Configurable SMS Edge Function, Payment Webhook HMAC-SHA256 Edge Function, In-app Notifications)
- [x] **Phase 8 — Reporting and Analytics** (Sales, Collections, Outstanding, Overdue, Expenses reports with date/currency filters, CSV & Printable PDF exports)
- [x] **Phase 9 — Subscriptions and Super Admin** (Database-driven plans in TZS, Monthly/Annual cycles, Backend entitlement enforcement, Super-Admin Dashboard, Tenant Management, Plan Editor, Support Queue, Audit Logs)
- [x] **Phase 10 — Mac-Invoice AI** (Secure `mac-invoice-ai` Edge Function with deterministic tenant-scoped SQL queries, EN/SW support, optional Gemini enrichment, usage tracking & plan quota)
- [x] **Phase 11 — Final Design and Experience** (Public marketing site: Home, Features, Pricing, About, Contact, FAQ, Terms, Privacy, SEO meta tags, `robots.txt`, `sitemap.xml`, responsive mobile/tablet/desktop layouts)
- [x] **Phase 12 — Testing and Security Audit** (TypeScript strict check, Vitest automated test suite passing, production build verified)
- [x] **Phase 13 — Production Deployment Readiness** (Complete technical documentation suite, `.env.example`, backup/PITR & rollback runbooks)

---

## Remaining External Credentials Required Before Live Go-Live

1. `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` (and `SUPABASE_SERVICE_ROLE_KEY` for webhooks)
2. `RESEND_API_KEY` & verified `RESEND_FROM_EMAIL` domain
3. `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SECRET_KEY`, `SMS_SENDER_ID` (e.g., Beem Africa)
4. `PAYMENT_PROVIDER`, `PAYMENT_API_KEY`, `PAYMENT_API_SECRET`, `PAYMENT_WEBHOOK_SECRET` (e.g., Selcom / Pesapal / AzamPay)
5. `GEMINI_API_KEY` (optional for natural-language AI synthesis; deterministic mode works without it)
