// Mac-Invoice AI Edge Function
// Uses deterministic, tenant-scoped SQL queries for all financial figures.
// Optionally uses Gemini API (server-side only) for natural-language synthesis in English or Swahili.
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

    const { businessId, question, language = 'en' } = await req.json();
    if (!businessId || !question) {
      return new Response(JSON.stringify({ error: 'businessId and question are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check subscription AI quota on backend
    const { data: ent } = await supabase.rpc('check_subscription_entitlement', {
      p_business_id: businessId,
      p_resource: 'ai_queries',
    });
    if (ent && ent.allowed === false) {
      return new Response(
        JSON.stringify({
          error: `Monthly Mac-Invoice AI limit reached (${ent.current}/${ent.limit}). Upgrade your plan for additional AI queries.`,
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch deterministic, RLS-enforced tenant records
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const today = new Date().toISOString().slice(0, 10);

    const [{ data: business }, { data: invoices = [] }, { data: payments = [] }, { data: expenses = [] }] =
      await Promise.all([
        supabase.from('businesses').select('name, default_currency').eq('id', businessId).single(),
        supabase
          .from('invoices')
          .select('invoice_number, status, issue_date, due_date, currency, total_amount, amount_paid, balance_due, customer:customers(name, company_name)')
          .eq('business_id', businessId),
        supabase
          .from('payments')
          .select('amount, refunded_amount, currency, payment_date, status')
          .eq('business_id', businessId),
        supabase
          .from('expenses')
          .select('amount, currency, expense_date, description')
          .eq('business_id', businessId),
      ]);

    const currency = business?.default_currency || 'TZS';
    const invList = (invoices ?? []).filter((i: any) => i.currency === currency && i.status !== 'cancelled' && i.status !== 'draft');
    const payList = (payments ?? []).filter((p: any) => p.currency === currency && ['confirmed', 'partially_refunded', 'refunded'].includes(p.status));
    const expList = (expenses ?? []).filter((e: any) => e.currency === currency);

    const collectedToday = payList
      .filter((p: any) => p.payment_date === today)
      .reduce((s: number, p: any) => s + (Number(p.amount) - Number(p.refunded_amount)), 0);

    const collectedThisMonth = payList
      .filter((p: any) => p.payment_date.startsWith(monthPrefix))
      .reduce((s: number, p: any) => s + (Number(p.amount) - Number(p.refunded_amount)), 0);

    const invoicedThisMonth = invList
      .filter((i: any) => i.issue_date.startsWith(monthPrefix))
      .reduce((s: number, i: any) => s + Number(i.total_amount), 0);

    const expensesThisMonth = expList
      .filter((e: any) => e.expense_date.startsWith(monthPrefix))
      .reduce((s: number, e: any) => s + Number(e.amount), 0);

    const overdueInvoices = invList.filter((i: any) => i.status === 'overdue' && Number(i.balance_due) > 0);
    const totalOutstanding = invList.reduce((s: number, i: any) => s + Number(i.balance_due), 0);

    const metrics = {
      business_name: business?.name,
      currency,
      period_month: monthPrefix,
      collected_today: Number(collectedToday.toFixed(2)),
      collected_this_month: Number(collectedThisMonth.toFixed(2)),
      invoiced_this_month: Number(invoicedThisMonth.toFixed(2)),
      expenses_this_month: Number(expensesThisMonth.toFixed(2)),
      net_operating_cash_this_month: Number((collectedThisMonth - expensesThisMonth).toFixed(2)),
      total_outstanding_receivables: Number(totalOutstanding.toFixed(2)),
      overdue_invoice_count: overdueInvoices.length,
      overdue_invoices: overdueInvoices.slice(0, 5).map((i: any) => ({
        invoice_number: i.invoice_number,
        customer: i.customer?.company_name || i.customer?.name || 'Customer',
        balance_due: Number(i.balance_due),
        due_date: i.due_date,
      })),
    };

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const geminiModel = Deno.env.get('AI_MODEL') || 'gemini-2.5-flash';
    let answer = '';
    let provider = 'deterministic';

    if (geminiKey) {
      const systemInstruction =
        language === 'sw'
          ? 'Wewe ni Mac-Invoice AI wa MacTech Digital. Jibu kwa Kiswahili fasaha ukitumia TAKWIMU HALISI pekee zilizotolewa kwenye JSON. Usibuni namba yoyote. Tofautisha kati ya ankara zilizotolewa na fedha halisi zilizokusanywa.'
          : 'You are Mac-Invoice AI by MacTech Digital. Answer concisely in English using ONLY the verified database metrics provided in JSON. Never invent figures. Clearly distinguish invoiced amounts from collected cash.';

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemInstruction}\n\nVerified Business Metrics JSON:\n${JSON.stringify(metrics, null, 2)}\n\nUser Question: ${question}`,
                  },
                ],
              },
            ],
          }),
        }
      );

      if (geminiRes.ok) {
        const gJson = await geminiRes.json();
        answer = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (answer) provider = `gemini:${geminiModel}`;
      }
    }

    if (!answer) {
      answer =
        language === 'sw'
          ? `Muhtasari wa ${metrics.business_name} (${monthPrefix}, ${currency}):\n• Fedha zilizokusanywa leo: ${currency} ${metrics.collected_today.toLocaleString()}\n• Fedha zilizokusanywa mwezi huu: ${currency} ${metrics.collected_this_month.toLocaleString()}\n• Jumla ya ankara mwezi huu: ${currency} ${metrics.invoiced_this_month.toLocaleString()}\n• Matumizi ya mwezi huu: ${currency} ${metrics.expenses_this_month.toLocaleString()}\n• Deni linalodaiwa (Outstanding): ${currency} ${metrics.total_outstanding_receivables.toLocaleString()}\n• Ankara zilizopitiliza muda: ${metrics.overdue_invoice_count}`
          : `Financial summary for ${metrics.business_name} (${monthPrefix}, ${currency}):\n• Cash collected today: ${currency} ${metrics.collected_today.toLocaleString()}\n• Cash collected this month: ${currency} ${metrics.collected_this_month.toLocaleString()}\n• Total invoiced this month: ${currency} ${metrics.invoiced_this_month.toLocaleString()}\n• Operating expenses this month: ${currency} ${metrics.expenses_this_month.toLocaleString()}\n• Estimated net operating cash: ${currency} ${metrics.net_operating_cash_this_month.toLocaleString()}\n• Total outstanding receivables: ${currency} ${metrics.total_outstanding_receivables.toLocaleString()}\n• Overdue invoices: ${metrics.overdue_invoice_count}`;
    }

    await supabase.from('ai_usage').insert({
      business_id: businessId,
      user_id: userRes.user.id,
      question: question.slice(0, 500),
      language,
      provider,
      tokens_used: 0,
    });

    return new Response(
      JSON.stringify({
        answer,
        metrics,
        provider,
        disclaimer:
          language === 'sw'
            ? 'Taarifa hizi zimetolewa kwa msaada wa Mac-Invoice AI kutoka kumbukumbu za biashara yako. Kwa mahesabu rasmi ya kodi, rejea ripoti rasmi za uhasibu.'
            : 'AI-generated operational insight derived from your authorized database records. For statutory accounting or tax filings, verify against formal financial reports.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
