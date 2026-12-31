import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Plus, Send } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  addTicketReply,
  createSupportTicket,
  listSupportTickets,
  listTicketReplies,
} from '@/services/platformService';
import { formatDate } from '@/lib/utils';
import type { SupportTicket } from '@/types/database';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

export function SupportPage() {
  const qc = useQueryClient();
  const { user, activeBusiness } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [newOpen, setNewOpen] = useState(false);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [form, setForm] = useState({
    subject: '',
    category: 'technical' as SupportTicket['category'],
    priority: 'medium' as SupportTicket['priority'],
    description: '',
  });

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['support_tickets', businessId],
    queryFn: () => listSupportTickets(businessId),
    enabled: Boolean(businessId),
  });

  const { data: replies = [] } = useQuery({
    queryKey: ['support_replies', selected?.id],
    queryFn: () => listTicketReplies(selected!.id),
    enabled: Boolean(selected?.id),
  });

  const createMut = useMutation({
    mutationFn: () =>
      createSupportTicket({
        business_id: businessId,
        user_id: user!.id,
        ...form,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support_tickets', businessId] });
      setNewOpen(false);
      setForm({ subject: '', category: 'technical', priority: 'medium', description: '' });
      toast({ variant: 'success', title: 'Support ticket submitted' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const replyMut = useMutation({
    mutationFn: () => addTicketReply(selected!.id, user!.id, replyText, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support_replies', selected?.id] });
      setReplyText('');
      toast({ variant: 'success', title: 'Reply sent' });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Support"
        description="Submit technical, billing, or account support tickets directly to the MacTech Digital team."
        actions={
          <Button onClick={() => setNewOpen(true)}>
            <Plus className="h-4 w-4" /> New Support Ticket
          </Button>
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="h-5 w-5" />}
          title="No support tickets"
          description="Need help with billing, templates, or integrations? Open a support ticket and our team will respond."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="divide-y divide-slate-100 lg:col-span-1">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelected(t)}
                className={`block w-full p-4 text-left transition-colors hover:bg-slate-50 ${
                  selected?.id === t.id ? 'bg-blue-50/50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">{t.subject}</p>
                  <Badge variant={statusBadgeVariant(t.status)}>{formatStatusLabel(t.status)}</Badge>
                </div>
                <p className="mt-1 text-xs capitalize text-slate-500">
                  {t.category.replace(/_/g, ' ')} • {t.priority} • {formatDate(t.created_at)}
                </p>
              </button>
            ))}
          </Card>

          <Card className="lg:col-span-2">
            {selected ? (
              <>
                <CardHeader
                  title={selected.subject}
                  description={`Category: ${selected.category} • Priority: ${selected.priority}`}
                  action={
                    <Badge variant={statusBadgeVariant(selected.status)}>
                      {formatStatusLabel(selected.status)}
                    </Badge>
                  }
                />
                <CardBody className="space-y-4">
                  <div className="rounded-md bg-slate-50 p-3.5 text-sm text-slate-700">
                    {selected.description}
                  </div>
                  <div className="space-y-3">
                    {replies.map((r) => (
                      <div
                        key={r.id}
                        className={`rounded-md border p-3 text-xs ${
                          r.is_admin_reply
                            ? 'border-blue-200 bg-blue-50/60'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="font-semibold text-slate-900">
                          {r.is_admin_reply ? 'MacTech Digital Support' : r.profile?.full_name || 'You'}
                        </p>
                        <p className="mt-1 text-slate-700">{r.message}</p>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (replyText.trim()) replyMut.mutate();
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply..."
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                    <Button type="submit" loading={replyMut.isPending}>
                      <Send className="h-4 w-4" /> Send
                    </Button>
                  </form>
                </CardBody>
              </>
            ) : (
              <CardBody className="py-12 text-center text-sm text-slate-500">
                Select a ticket on the left to view conversation details.
              </CardBody>
            )}
          </Card>
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Submit Support Ticket">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Subject"
            required
            value={form.subject}
            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as SupportTicket['category'] }))}
              options={[
                { value: 'technical', label: 'Technical Support' },
                { value: 'billing', label: 'Billing & Subscription' },
                { value: 'account', label: 'Account & Team' },
                { value: 'feature_request', label: 'Feature Request' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as SupportTicket['priority'] }))}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]}
            />
          </div>
          <Textarea
            label="Describe your issue"
            required
            rows={4}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Submit Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
