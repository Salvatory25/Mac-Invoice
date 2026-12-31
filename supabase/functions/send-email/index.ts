// Mac-Invoice Edge Function: Transactional Email via Resend
// Enforces JWT authentication and tenant membership before sending.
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
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { businessId, to, subject, html, entityType, entityId } = await req.json();
    if (!businessId || !to || !subject || !html) {
      return new Response(JSON.stringify({ error: 'Missing required email fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify caller belongs to this business via RLS-protected membership check
    const { data: membership } = await supabase
      .from('business_memberships')
      .select('id, role')
      .eq('business_id', businessId)
      .eq('user_id', userRes.user.id)
      .eq('status', 'active')
      .maybeSingle();

    if (!membership) {
      return new Response(JSON.stringify({ error: 'Forbidden: Not a member of this business' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail = Deno.env.get('RESEND_FROM_EMAIL');

    if (!resendApiKey || !fromEmail) {
      await supabase.from('communication_logs').insert({
        business_id: businessId,
        channel: 'email',
        recipient: to,
        subject,
        entity_type: entityType ?? null,
        entity_id: entityId ?? null,
        provider: 'resend',
        status: 'unconfigured',
        error_message: 'RESEND_API_KEY or RESEND_FROM_EMAIL not configured',
        sent_by: userRes.user.id,
      });

      return new Response(
        JSON.stringify({
          status: 'unconfigured',
          message:
            'Email delivery is not yet configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in Supabase Edge Function secrets.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromEmail, to: [to], subject, html }),
    });

    const resendBody = await resendRes.json();
    const succeeded = resendRes.ok;

    await supabase.from('communication_logs').insert({
      business_id: businessId,
      channel: 'email',
      recipient: to,
      subject,
      entity_type: entityType ?? null,
      entity_id: entityId ?? null,
      provider: 'resend',
      provider_message_id: resendBody?.id ?? null,
      status: succeeded ? 'sent' : 'failed',
      error_message: succeeded ? null : JSON.stringify(resendBody),
      sent_by: userRes.user.id,
    });

    return new Response(
      JSON.stringify({
        status: succeeded ? 'sent' : 'failed',
        provider_message_id: resendBody?.id ?? null,
        message: succeeded ? 'Email delivered to Resend.' : 'Email delivery failed.',
      }),
      { status: succeeded ? 200 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
