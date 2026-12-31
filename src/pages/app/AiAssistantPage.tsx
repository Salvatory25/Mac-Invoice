import { useState } from 'react';
import { Sparkles, Send, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { askMacInvoiceAI } from '@/services/platformService';
import { PageHeader, Alert } from '@/components/ui/Feedback';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  disclaimer?: string;
}

const SAMPLE_PROMPTS: Record<'en' | 'sw', string[]> = {
  en: [
    'How much did my business collect this month?',
    'Which invoices are overdue right now?',
    'Summarize my business financial performance this month.',
    'How much did I spend on operating expenses this month?',
  ],
  sw: [
    'Biashara yangu imekusanya kiasi gani mwezi huu?',
    'Ni ankara zipi zimepitiliza muda wa malipo?',
    'Nipe muhtasari wa utendaji wa biashara yangu mwezi huu.',
    'Nimetumia kiasi gani kwenye matumizi mwezi huu?',
  ],
};

export function AiAssistantPage() {
  const { activeBusiness } = useAuth();
  const [language, setLanguage] = useState<'en' | 'sw'>(activeBusiness?.language ?? 'en');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  const handleAsk = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || !activeBusiness) return;
    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);

    try {
      const res = await askMacInvoiceAI({
        businessId: activeBusiness.id,
        question: q,
        language,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          provider: res.provider,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            err instanceof Error
              ? `Could not reach Mac-Invoice AI backend: ${err.message}`
              : 'Mac-Invoice AI backend is not deployed yet. Deploy the mac-invoice-ai Supabase Edge Function.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mac-Invoice AI"
        description="Ask natural-language questions about your business finances in English or Swahili."
        actions={
          <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`rounded px-2.5 py-1 text-xs font-semibold ${
                language === 'en' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('sw')}
              className={`rounded px-2.5 py-1 text-xs font-semibold ${
                language === 'sw' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              Kiswahili
            </button>
          </div>
        }
      />

      <Alert variant="info" title="Deterministic Financial Grounding & Tenant Security">
        Mac-Invoice AI queries only <strong>{activeBusiness?.name}</strong>&apos;s authorized database
        records through a secure backend Edge Function. It never modifies, cancels, or pays financial
        documents autonomously.
      </Alert>

      <Card>
        <CardBody className="space-y-5">
          {/* Quick Prompts */}
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS[language].map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => handleAsk(prompt)}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-navy-700 hover:bg-navy-50 hover:text-navy-900"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Conversation */}
          <div className="min-h-[280px] space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center text-slate-500">
                <Sparkles className="h-8 w-8 text-navy-700" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  {language === 'sw'
                    ? 'Karibu kwenye Mac-Invoice AI'
                    : 'Welcome to Mac-Invoice AI'}
                </p>
                <p className="mt-1 max-w-md text-xs">
                  {language === 'sw'
                    ? 'Uliza swali lolote kuhusu ankara, malipo, madeni, au matumizi ya biashara yako.'
                    : 'Ask about collections, overdue invoices, expenses, or monthly performance.'}
                </p>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-2xl rounded-lg px-4 py-3 text-sm ${
                      m.role === 'user'
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-800 shadow-sm'
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                    {m.disclaimer ? (
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          {m.disclaimer}
                        </span>
                        {m.provider ? <Badge variant="neutral">{m.provider}</Badge> : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                language === 'sw'
                  ? 'Andika swali lako hapa...'
                  : 'Ask Mac-Invoice AI about your finances...'
              }
              className="flex-1 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none"
            />
            <Button type="submit" loading={loading}>
              <Send className="h-4 w-4" /> Ask
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
