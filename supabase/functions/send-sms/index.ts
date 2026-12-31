// Mac-Invoice Edge Function: Provider-Agnostic SMS Adapter (Beem Africa / NextSMS / Africa's Talking)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userRes } = await supabase.auth.getUser();
    if (!userRes.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { businessId, to, message, entityType, entityId } = await req.json();
    const { data: membership } = await supabase
      .from('business_memberships')
      .select('id')
      .eq('business_id', businessId)
      .eq('user_id', userRes.user.id)
      .eq('status', 'active')
      .maybeSingle();

    if (!membership) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const provider = Deno.env.get('SMS_PROVIDER') || 'unconfigured';
    const apiKey = Deno.env.get('SMS_API_KEY');
    const secretKey = Deno.env.get('SMS_SECRET_KEY');
    const senderId = Deno.env.get('SMS_SENDER_ID') || 'MAC-INVOICE';

    if (!apiKey || !secretKey || provider === 'unconfigured') {
      await supabase.from('communication_logs').insert({
        business_id: businessId,
        channel: 'sms',
        recipient: to,
        subject: message.slice(0, 80),
        entity_type: entityType ?? null,
        entity_id: entityId ?? null,
        provider,
        status: 'unconfigured',
        error_message: 'SMS provider secrets not configured',
        sent_by: userRes.user.id,
      });

      return new Response(
        JSON.stringify({
          status: 'unconfigured',
          message:
            'SMS provider is not configured. Set SMS_PROVIDER, SMS_API_KEY, SMS_SECRET_KEY, and SMS_SENDER_ID in Supabase secrets.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let ok = false;
    let providerMessageId: string | null = null;
    let errorMsg: string | null = null;

    if (provider === 'beem') {
      const auth = btoa(`${apiKey}:${secretKey}`);
      const res = await fetch('https://apisms.beem.africa/v1/send', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source_addr: senderId,
          encoding: 0,
          message,
          recipients: [{ recipient_id: 1, dest_addr: to.replace(/^\+/, '') }],
        }),
      });
      const json = await res.json();
      ok = res.ok && json?.successful === true;
      providerMessageId = json?.request_id ? String(json.request_id) : null;
      if (!ok) errorMsg = JSON.stringify(json);
    } else {
      errorMsg = `Unsupported SMS_PROVIDER: ${provider}`;
    }

    await supabase.from('communication_logs').insert({
      business_id: businessId,
      channel: 'sms',
      recipient: to,
      subject: message.slice(0, 80),
      entity_type: entityType ?? null,
      entity_id: entityId ?? null,
      provider,
      provider_message_id: providerMessageId,
      status: ok ? 'sent' : 'failed',
      error_message: errorMsg,
      sent_by: userRes.user.id,
    });

    return new Response(
      JSON.stringify({ status: ok ? 'sent' : 'failed', message: ok ? 'SMS sent.' : errorMsg }),
      { status: ok ? 200 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
