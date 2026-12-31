import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/FormControls';
import { Alert } from '@/components/ui/Feedback';

export function QuotationApprovalPage() {
  const { token } = useParams<{ token: string }>();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ status: string; quotation_number: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDecision = async (decision: 'accepted' | 'rejected') => {
    if (!token) return;
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc('respond_to_public_quotation', {
      p_token: token,
      p_decision: decision,
      p_reason: decision === 'rejected' ? reason : null,
    });
    setLoading(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setResult(data);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex justify-center">
          <Logo showTagline />
        </div>
        <h1 className="text-center text-xl font-bold text-slate-900">Quotation Approval</h1>
        <p className="mt-1 text-center text-sm text-slate-500">
          Review and confirm your response to this quotation. Your decision notifies the business immediately.
        </p>

        {error ? (
          <Alert variant="error" className="mt-5">
            {error}
          </Alert>
        ) : null}

        {result ? (
          <Alert variant="success" title="Response Recorded" className="mt-5">
            Quotation <strong>{result.quotation_number}</strong> has been marked as{' '}
            <strong>{result.status}</strong>. Thank you!
          </Alert>
        ) : (
          <div className="mt-6 space-y-4">
            <Textarea
              label="Optional Comment or Rejection Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Add any feedback for the business..."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                variant="primary"
                loading={loading}
                onClick={() => handleDecision('accepted')}
                className="w-full"
              >
                <CheckCircle2 className="h-4 w-4" /> Accept Quotation
              </Button>
              <Button
                variant="danger"
                loading={loading}
                onClick={() => handleDecision('rejected')}
                className="w-full"
              >
                <XCircle className="h-4 w-4" /> Decline Quotation
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
