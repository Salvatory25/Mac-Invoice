# Mac-Invoice — External API Integrations

Every external provider is isolated behind a secure Supabase Edge Function. No external API secrets are stored in frontend code, and no integration ever simulates delivery when unconfigured.

| Integration | Edge Function | Required Server Secrets | Current Status |
| :--- | :--- | :--- | :--- |
| **Transactional Email (Resend)** | `supabase/functions/send-email` | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Implemented — awaiting MacTech Digital Resend credentials & verified domain |
| **SMS Notifications (Beem Africa / NextSMS)** | `supabase/functions/send-sms` | `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SECRET_KEY`, `SMS_SENDER_ID` | Implemented — awaiting SMS provider credentials |
| **Payment Gateway Webhooks (Mobile Money / Card)** | `supabase/functions/payment-webhook` | `PAYMENT_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` | Implemented with HMAC-SHA256 verification & idempotency — awaiting Selcom/Pesapal/AzamPay credentials |
| **Mac-Invoice AI (Gemini API)** | `supabase/functions/mac-invoice-ai` | `GEMINI_API_KEY`, `AI_MODEL` (optional; falls back to deterministic EN/SW summary) | Implemented — works deterministically out of the box; optional Gemini enrichment when key is set |
| **WhatsApp Business Cloud API** | Ready via `communication_logs` (`channel='whatsapp'`) | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Schema & logging ready — pending Meta Business verification |
