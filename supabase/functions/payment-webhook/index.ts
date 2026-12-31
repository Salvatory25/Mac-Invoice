// Mac-Invoice Edge Function: Verified Payment Gateway Webhook Receiver
// Validates HMAC-SHA256 signature and idempotency before confirming any payment.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

async function verifyHmacSignature(payload: string, signature: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (expectedHex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const webhookSecret = Deno.env.get('PAYMENT_WEBHOOK_SECRET');
  if (!webhookSecret) {
    return new Response(
      JSON.stringify({ error: 'PAYMENT_WEBHOOK_SECRET is not configured on server' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-mac-signature') || req.headers.get('x-webhook-signature') || '';
  const valid = await verifyHmacSignature(rawBody, signature, webhookSecret);
  if (!valid) {
    return new Response(JSON.stringify({ error: 'Invalid webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const event = JSON.parse(rawBody);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // Idempotent recording of verified subscription payment transaction
  if (event.type === 'subscription.payment_confirmed' && event.provider_reference) {
    const { data: existing } = await supabase
      .from('payment_transactions')
      .select('id')
      .eq('provider_reference', event.provider_reference)
      .maybeSingle();

    if (existing) {
      return new Response(JSON.stringify({ status: 'duplicate_ignored' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await supabase.from('payment_transactions').insert({
      business_id: event.business_id,
      subscription_id: event.subscription_id ?? null,
      provider: event.provider ?? 'gateway',
      provider_reference: event.provider_reference,
      amount: event.amount,
      currency: event.currency ?? 'TZS',
      status: 'confirmed',
      verified_at: new Date().toISOString(),
      metadata: event,
    });

    if (event.subscription_id) {
      await supabase
        .from('subscriptions')
        .update({
          status: 'active',
          current_period_start: new Date().toISOString(),
          current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(),
        })
        .eq('id', event.subscription_id);
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
