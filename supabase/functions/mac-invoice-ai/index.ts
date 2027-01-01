// Mac-Invoice AI Edge Function
// Uses deterministic, tenant-scoped SQL queries for all financial figures,
// and Google Gemini (server-side only, via x-goog-api-key header) for
// intelligent natural-language answers in English or Swahili.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const FALLBACK_MODELS = [
  'gemini-flash-latest',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
];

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
        supabase
          .from('businesses')
          .select('name, industry, country, default_currency')
          .eq('id', businessId)
          .single(),
        supabase
          .from('invoices')
          .select('invoice_number, status, issue_date, due_date, currency, total_amount, amount_paid, balance_due, customer_id, customer:customers(name, company_name)')
          .eq('business_id', businessId)
          .order('issue_date', { ascending: false }),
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
    const invList = (invoices ?? []).filter(
      (i: any) => i.currency === currency && i.status !== 'cancelled' && i.status !== 'draft'
    );
    const payList = (payments ?? []).filter(
      (p: any) => p.currency === currency && ['confirmed', 'partially_refunded', 'refunded'].includes(p.status)
    );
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

    // Top customers by invoiced value
    const customerTotals = new Map<string, { name: string; invoiced: number; balance_due: number }>();
    for (const inv of invList) {
      const name = inv.customer?.company_name || inv.customer?.name || 'Customer';
      const cur = customerTotals.get(inv.customer_id) ?? { name, invoiced: 0, balance_due: 0 };
      cur.invoiced += Number(inv.total_amount);
      cur.balance_due += Number(inv.balance_due);
      customerTotals.set(inv.customer_id, cur);
    }
    const topCustomers = Array.from(customerTotals.values())
      .sort((a, b) => b.invoiced - a.invoiced)
      .slice(0, 5)
      .map((c) => ({
        name: c.name,
        invoiced: Number(c.invoiced.toFixed(2)),
        balance_due: Number(c.balance_due.toFixed(2)),
      }));

    const metrics = {
      business_name: business?.name || 'Your Business',
      industry: business?.industry || 'General Business',
      country: business?.country || 'Tanzania',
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
      top_customers: topCustomers,
      total_issued_invoices: invList.length,
    };

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const configuredModel = Deno.env.get('AI_MODEL');
    const candidateModels = Array.from(
      new Set([
        ...(configuredModel && configuredModel !== 'gemini-2.5-flash' ? [configuredModel] : []),
        ...FALLBACK_MODELS,
      ])
    );

    let answer = '';
    let provider = 'deterministic';
    let lastError = '';

    if (geminiKey) {
      const systemInstruction =
        language === 'sw'
          ? `Wewe ni Mac-Invoice AI, msaidizi mahiri wa biashara na fedha wa MacTech Digital.
Jibu swali la mtumiaji MOJA KWA MOJA kwa Kiswahili fasaha, wazi, na kitaalamu.
1. Ikiwa mtumiaji anauliza kuhusu takwimu za biashara yake (mapato, malipo, madeni, wateja, matumizi), tumia TAKWIMU HALISI PEKEE zilizopo kwenye JSON hapa chini. Usibuni namba yoyote, na tofautisha wazi kati ya ankara zilizotolewa (invoiced) na fedha halisi zilizokusanywa (cash collected).
2. Ikiwa mtumiaji anaomba msaada wa kuandika maelezo ya ankara, proforma invoice, masharti ya malipo (Terms & Conditions), ujumbe wa kukumbusha malipo, au ushauri wa biashara, mwandikie maandishi safi, ya kitaalamu, na tayari kutumika kwa biashara yake (${metrics.business_name}, ${metrics.country}, ${metrics.currency}).
3. Usidai kamwe kuwa umebadilisha au kulipa ankara yoyote moja kwa moja.`
          : `You are Mac-Invoice AI, an intelligent business finance and invoicing assistant built by MacTech Digital.
Answer the user's actual question DIRECTLY, accurately, and concisely in clear professional English (or match Swahili if the user writes in Swahili).
1. When the user asks about their business numbers (collections, revenue, overdue invoices, top customers, expenses, cash flow), use ONLY the verified database metrics provided in the JSON below. Never invent figures, and always distinguish invoiced revenue from actual cash collected.
2. When the user asks for help drafting invoice/proforma/quotation descriptions, Terms & Conditions, payment instructions, client follow-up reminders, or business/invoicing guidance, write clean, ready-to-use, professional text tailored to their business (${metrics.business_name}, ${metrics.industry}, ${metrics.country}, ${metrics.currency}).
3. Never claim to have created, modified, cancelled, or paid any financial record automatically.`;

      for (const model of candidateModels) {
        try {
          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': geminiKey,
              },
              body: JSON.stringify({
                system_instruction: {
                  parts: [{ text: systemInstruction }],
                },
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `Verified Business Context JSON:\n${JSON.stringify(metrics, null, 2)}\n\nUser Question:\n${question}`,
                      },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.35,
                  maxOutputTokens: 1024,
                },
              }),
            }
          );

          if (geminiRes.ok) {
            const gJson = await geminiRes.json();
            const text = gJson?.candidates?.[0]?.content?.parts
              ?.map((p: { text?: string }) => p.text || '')
              .join('')
              .trim();
            if (text) {
              answer = text;
              provider = `gemini:${model}`;
              break;
            }
          } else {
            lastError = `${model}: HTTP ${geminiRes.status}`;
          }
        } catch (e) {
          lastError = `${model}: ${e instanceof Error ? e.message : 'network error'}`;
        }
      }
    }

    if (!answer) {
      answer =
        language === 'sw'
          ? `Muhtasari wa ${metrics.business_name} (${monthPrefix}, ${currency}):\n• Fedha zilizokusanywa leo: ${currency} ${metrics.collected_today.toLocaleString()}\n• Fedha zilizokusanywa mwezi huu: ${currency} ${metrics.collected_this_month.toLocaleString()}\n• Jumla ya ankara mwezi huu: ${currency} ${metrics.invoiced_this_month.toLocaleString()}\n• Matumizi ya mwezi huu: ${currency} ${metrics.expenses_this_month.toLocaleString()}\n• Deni linalodaiwa (Outstanding): ${currency} ${metrics.total_outstanding_receivables.toLocaleString()}\n• Ankara zilizopitiliza muda: ${metrics.overdue_invoice_count}`
          : `Financial summary for ${metrics.business_name} (${monthPrefix}, ${currency}):\n• Cash collected today: ${currency} ${metrics.collected_today.toLocaleString()}\n• Cash collected this month: ${currency} ${metrics.collected_this_month.toLocaleString()}\n• Total invoiced this month: ${currency} ${metrics.invoiced_this_month.toLocaleString()}\n• Operating expenses this month: ${currency} ${metrics.expenses_this_month.toLocaleString()}\n• Estimated net operating cash: ${currency} ${metrics.net_operating_cash_this_month.toLocaleString()}\n• Total outstanding receivables: ${currency} ${metrics.total_outstanding_receivables.toLocaleString()}\n• Overdue invoices: ${metrics.overdue_invoice_count}${lastError ? `\n\n(AI synthesis temporarily unavailable: ${lastError})` : ''}`;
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
