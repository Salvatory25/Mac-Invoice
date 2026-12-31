# Mac-Invoice — Production Deployment, Backup & Rollback Guide

> **Note:** Do not deploy or apply migrations to a live production environment without explicit authorization from MacTech Digital.

## 1. Prerequisites
- Node.js 20+ (verified on Node v24.22.1)
- Supabase project (PostgreSQL 15+, Auth, Storage, Edge Functions)
- Hosting platform (Vercel, Cloudflare Pages, or Nginx static hosting)
- Verified sending domain in Resend (for transactional email)

## 2. Environment Variables
Copy `.env.example` to `.env.local` (for local dev) or configure in your hosting dashboard:
- `VITE_APP_NAME=Mac-Invoice`
- `VITE_APP_URL=https://mac-invoice.mactechdigital.co.tz`
- `VITE_SUPABASE_URL=https://<project-ref>.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<anon-key>`

Set server-only secrets via Supabase CLI (`supabase secrets set`):
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SECRET_KEY`, `SMS_SENDER_ID`
- `PAYMENT_PROVIDER`, `PAYMENT_API_KEY`, `PAYMENT_API_SECRET`, `PAYMENT_WEBHOOK_SECRET`
- `GEMINI_API_KEY`, `AI_MODEL`

## 3. Database Migration & Storage Setup
```bash
supabase link --project-ref <your-project-ref>
supabase db push
```
Create a public/authenticated Storage bucket named `business-assets` in Supabase Dashboard for business logos and receipt uploads, with folder-level RLS scoped to `business_id`.

## 4. Deploy Edge Functions
```bash
supabase functions deploy send-email
supabase functions deploy send-sms
supabase functions deploy payment-webhook --no-verify-jwt
supabase functions deploy mac-invoice-ai
```

## 5. Provision Initial Super-Admin
Run in Supabase SQL Editor (server-side only):
```sql
UPDATE public.profiles SET is_super_admin = TRUE WHERE email = 'admin@mactechdigital.co.tz';
```

## 6. Build & Deploy Frontend
```bash
npm ci
npm run typecheck
npm test
npm run build
```
Deploy the generated `dist/` folder with SPA fallback routing (`/* -> /index.html`).

## 7. Backup, Recovery & Rollback Strategy
- **Daily Automated Backups:** Enable Supabase Point-in-Time Recovery (PITR) on Pro/Team plan for continuous WAL archiving and minute-level recovery.
- **Logical Dumps:** Schedule weekly `pg_dump` snapshots stored in encrypted off-site object storage.
- **Frontend Rollback:** Re-promote the previous immutable deployment build in Vercel/hosting dashboard (instant < 30s).
- **Database Rollback:** All migrations are additive; avoid destructive `DROP` statements in production. Restore from PITR or pre-migration snapshot if an incident occurs.
