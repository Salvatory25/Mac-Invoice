import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CreditCard,
  LifeBuoy,
  Plus,
  Edit2,
  Users,
  Search,
  Clock,
  ArrowRight,
  Banknote,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  addTicketReply,
  adminApproveBusiness,
  adminDeleteBusiness,
  adminUpdateSubscription,
  adminVerifyPayment,
  listAllBusinessesAdmin,
  listAllSubscriptionsAdmin,
  listAllUsersAdmin,
  listAuditLogs,
  listPaymentTransactionsAdmin,
  listSubscriptionPlans,
  listSupportTickets,
  listTicketReplies,
  saveSubscriptionPlanAdmin,
  toggleBusinessSuspension,
} from '@/services/platformService';
import { supabase } from '@/lib/supabase';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/utils';
import type { SubscriptionPlan, SupportTicket } from '@/types/database';
import { PageHeader, LoadingSpinner } from '@/components/ui/Feedback';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

export function AdminDashboardPage() {
  const { data: users = [], isLoading: uLoad } = useQuery({
    queryKey: ['admin_users'],
    queryFn: listAllUsersAdmin,
  });
  const { data: businesses = [], isLoading: bLoad } = useQuery({
    queryKey: ['admin_businesses'],
    queryFn: listAllBusinessesAdmin,
  });
  const { data: subs = [], isLoading: sLoad } = useQuery({
    queryKey: ['admin_subscriptions'],
    queryFn: listAllSubscriptionsAdmin,
  });
  const { data: transactions = [] } = useQuery({
    queryKey: ['admin_payment_transactions'],
    queryFn: listPaymentTransactionsAdmin,
  });
  const { data: tickets = [] } = useQuery({
    queryKey: ['admin_tickets'],
    queryFn: () => listSupportTickets(),
  });

  if (uLoad || bLoad || sLoad) return <LoadingSpinner />;

  const activeSubs = subs.filter((s) => s.status === 'active').length;
  const trialSubs = subs.filter((s) => s.status === 'trialing').length;
  const pendingTx = transactions.filter((t) => t.status === 'pending');
  const confirmedRevenue = transactions
    .filter((t) => t.status === 'confirmed')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const openTickets = tickets.filter((t) => ['open', 'in_progress'].includes(t.status)).length;

  return (
    <div className="space-y-6">
      {/* Executive Obsidian Glass Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#070a06] p-6 text-white shadow-[0_20px_50px_rgba(7,10,6,0.22)] sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#a3d929]/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#a3d929]/30 bg-[#a3d929]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#a3d929]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a3d929]" />
              MacTech Digital Super-Admin
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Mac-Invoice Platform Overview
            </h1>
            <p className="max-w-2xl text-xs text-neutral-400 sm:text-sm">
              Real-time SaaS command center for managing tenants, verifying Mobile Money payments, and monitoring platform health. Private tenant invoices remain isolated by PostgreSQL RLS.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/subscriptions"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#a3d929] px-4 py-2 text-xs font-extrabold text-neutral-950 shadow-[0_4px_20px_rgba(163,217,41,0.35)] transition hover:bg-[#b5e644]"
            >
              Verify Payments ({pendingTx.length})
            </Link>
            <Link
              to="/admin/businesses"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/10"
            >
              Manage Businesses
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Pending Payment Verifications"
          value={pendingTx.length}
          icon={<Clock className="h-4 w-4 text-amber-600" />}
        />
        <StatCard
          label="Confirmed Subscription Revenue"
          value={formatMoney(confirmedRevenue, 'TZS')}
          icon={<Banknote className="h-4 w-4 text-[#070a06]" />}
        />
        <StatCard
          label="Active Subscriptions"
          value={activeSubs}
          icon={<CreditCard className="h-4 w-4 text-emerald-600" />}
        />
        <StatCard
          label="Registered Users"
          value={users.length}
          icon={<Users className="h-4 w-4 text-[#070a06]" />}
        />
        <StatCard
          label="Businesses (Tenants)"
          value={businesses.length}
          icon={<Building2 className="h-4 w-4 text-[#070a06]" />}
        />
        <StatCard
          label={`Open Support Tickets (${trialSubs} Trials)`}
          value={openTickets}
          icon={<LifeBuoy className="h-4 w-4 text-sky-600" />}
        />
      </div>

      {/* Quick Action Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={`Pending Payment Verifications (${pendingTx.length})`}
            description="Review submitted Mobile Money / Bank references to activate accounts."
            action={
              <Link
                to="/admin/subscriptions"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
              >
                Open Queue <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardBody className="space-y-2.5">
            {pendingTx.length === 0 ? (
              <p className="text-xs text-slate-500">All submitted payments have been verified.</p>
            ) : (
              pendingTx.slice(0, 5).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/50 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{tx.business?.name || 'Business'}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Ref: {tx.provider_reference || '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums text-emerald-700">
                      {formatMoney(tx.amount, tx.currency)}
                    </p>
                    <Link
                      to="/admin/subscriptions"
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Verify →
                    </Link>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent Businesses"
            description="Latest tenant workspaces registered on Mac-Invoice."
            action={
              <Link
                to="/admin/businesses"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy-900 hover:underline"
              >
                Manage All <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardBody className="space-y-2.5">
            {businesses.slice(0, 5).map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">{b.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {b.country} • {b.default_currency}
                  </p>
                </div>
                <Badge variant={b.is_suspended ? 'danger' : 'success'}>
                  {b.is_suspended ? 'Suspended' : 'Active'}
                </Badge>
              </div>
            ))}
            {businesses.length === 0 ? (
              <p className="text-xs text-slate-500">No businesses registered yet.</p>
            ) : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin_users'],
    queryFn: listAllUsersAdmin,
  });

  if (isLoading) return <LoadingSpinner />;

  const q = search.toLowerCase().trim();
  const filtered = users.filter(
    (u) =>
      !q ||
      u.email.toLowerCase().includes(q) ||
      (u.full_name ?? '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Users"
        description="View all registered users, their assigned businesses, roles, and platform administrator status."
      />
      <Card className="p-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-700 focus:outline-none"
          />
        </div>
      </Card>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Platform Role</th>
                <th className="px-4 py-3">Businesses &amp; Roles</th>
                <th className="px-4 py-3">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{u.full_name || '—'}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.is_super_admin ? 'navy' : 'neutral'}>
                      {u.is_super_admin ? 'Super Admin' : 'Standard User'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {u.memberships && u.memberships.length > 0
                      ? u.memberships
                          .map((m) => `${m.business?.name ?? 'Business'} (${m.role})`)
                          .join(', ')
                      : 'No business yet'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number | string; icon: React.ReactNode }) {
  return (
    <Card>
      <CardBody className="flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
        </div>
        <div className="rounded-lg bg-slate-100 p-2.5">{icon}</div>
      </CardBody>
    </Card>
  );
}

export function AdminBusinessesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [suspendTargetId, setSuspendTargetId] = useState<string | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  const { data: businesses = [], isLoading } = useQuery({
    queryKey: ['admin_businesses'],
    queryFn: listAllBusinessesAdmin,
  });

  const approveMut = useMutation({
    mutationFn: (id: string) => adminApproveBusiness(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_businesses'] });
      qc.invalidateQueries({ queryKey: ['admin_subscriptions'] });
      qc.invalidateQueries({ queryKey: ['admin_payment_transactions'] });
      toast({ variant: 'success', title: 'Business approved & subscription activated!' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Approve failed', message: err.message }),
  });

  const suspendMut = useMutation({
    mutationFn: ({ id, suspend, why }: { id: string; suspend: boolean; why: string | null }) =>
      toggleBusinessSuspension(id, suspend, why, user!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_businesses'] });
      setSuspendTargetId(null);
      setSuspendReason('');
      toast({ variant: 'success', title: 'Business status updated & audit logged' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const deleteMut = useMutation({
    mutationFn: ({ id, why }: { id: string; why: string }) => adminDeleteBusiness(id, why),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_businesses'] });
      qc.invalidateQueries({ queryKey: ['admin_subscriptions'] });
      qc.invalidateQueries({ queryKey: ['admin_payment_transactions'] });
      qc.invalidateQueries({ queryKey: ['admin_users'] });
      setDeleteTarget(null);
      setDeleteReason('');
      toast({ variant: 'info', title: 'Business permanently deleted from database' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Delete failed', message: err.message }),
  });

  if (isLoading) return <LoadingSpinner />;

  const q = search.toLowerCase().trim();
  const filtered = businesses.filter(
    (b) =>
      !q ||
      b.name.toLowerCase().includes(q) ||
      (b.email ?? '').toLowerCase().includes(q) ||
      b.country.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registered Businesses (Tenants)"
        description="Directly approve & activate, suspend/reactivate, or permanently delete any business from the database."
      />

      <Card className="p-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search business name, email, or country..."
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-700 focus:outline-none"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Country / Currency</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Subscription</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((b) => {
                const subStatus = b.subscription?.status ?? 'trialing';
                const needsApproval = subStatus !== 'active' || b.is_suspended;
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{b.name}</p>
                      <p className="text-xs text-slate-500">{b.email || b.slug}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {b.country} • {b.default_currency}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={b.is_suspended ? 'danger' : 'success'}>
                        {b.is_suspended ? 'Suspended' : 'Active'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(subStatus)}>
                        {formatStatusLabel(subStatus)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(b.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {needsApproval ? (
                          <Button
                            size="sm"
                            loading={approveMut.isPending}
                            onClick={() => approveMut.mutate(b.id)}
                          >
                            Approve
                          </Button>
                        ) : null}
                        {b.is_suspended ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => suspendMut.mutate({ id: b.id, suspend: false, why: null })}
                          >
                            Reactivate
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSuspendTargetId(b.id)}
                          >
                            Suspend
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteTarget({ id: b.id, name: b.name })}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Suspend Modal */}
      <Modal
        open={Boolean(suspendTargetId)}
        onClose={() => setSuspendTargetId(null)}
        title="Suspend Business Account"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (suspendTargetId) {
              suspendMut.mutate({ id: suspendTargetId, suspend: true, why: suspendReason });
            }
          }}
          className="space-y-4"
        >
          <Textarea
            label="Suspension Reason (Audit Logged)"
            required
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSuspendTargetId(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={suspendMut.isPending}>
              Suspend Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Permanent Delete Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Permanently Delete "${deleteTarget?.name ?? ''}"`}
        description="This permanently removes the business and all its invoices, customers, payments, and subscriptions from the database. This action cannot be undone."
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (deleteTarget) {
              deleteMut.mutate({ id: deleteTarget.id, why: deleteReason });
            }
          }}
          className="space-y-4"
        >
          <Textarea
            label="Deletion Reason (Recorded in Platform Audit Log)"
            required
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="e.g. Duplicate test workspace / Requested by business owner"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={deleteMut.isPending}>
              Delete Permanently
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminPlansPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState<SubscriptionPlan | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    currency: 'TZS',
    monthly_price: '25000',
    semi_annual_price: '150000',
    annual_price: '300000',
    trial_days: '14',
    max_invoices_per_month: '',
    max_users: '',
    max_customers: '',
    max_ai_queries_per_month: '',
  });

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['admin_plans'],
    queryFn: () => listSubscriptionPlans(true),
  });

  const saveMut = useMutation({
    mutationFn: () =>
      saveSubscriptionPlanAdmin(
        {
          code: form.code.trim().toLowerCase(),
          name: form.name.trim(),
          description: form.description.trim() || null,
          currency: form.currency,
          monthly_price: Number(form.monthly_price) || 0,
          semi_annual_price: Number(form.semi_annual_price) || 0,
          annual_price: Number(form.annual_price) || 0,
          trial_days: Number(form.trial_days) || 0,
          max_invoices_per_month: form.max_invoices_per_month ? Number(form.max_invoices_per_month) : null,
          max_users: form.max_users ? Number(form.max_users) : null,
          max_customers: form.max_customers ? Number(form.max_customers) : null,
          max_ai_queries_per_month: form.max_ai_queries_per_month
            ? Number(form.max_ai_queries_per_month)
            : null,
        },
        editing?.id
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_plans'] });
      setOpen(false);
      toast({ variant: 'success', title: 'Plan saved' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Error', message: err.message }),
  });

  const openEdit = (p: SubscriptionPlan) => {
    setEditing(p);
    setForm({
      code: p.code,
      name: p.name,
      description: p.description ?? '',
      currency: p.currency,
      monthly_price: String(p.monthly_price),
      semi_annual_price: String(p.semi_annual_price ?? p.monthly_price * 6),
      annual_price: String(p.annual_price),
      trial_days: String(p.trial_days),
      max_invoices_per_month: p.max_invoices_per_month?.toString() ?? '',
      max_users: p.max_users?.toString() ?? '',
      max_customers: p.max_customers?.toString() ?? '',
      max_ai_queries_per_month: p.max_ai_queries_per_month?.toString() ?? '',
    });
    setOpen(true);
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans & Pricing"
        description="Dynamically configure SaaS plans, pricing, and resource entitlements without code changes."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setForm({
                code: '',
                name: '',
                description: '',
                currency: 'TZS',
                monthly_price: '25000',
                semi_annual_price: '150000',
                annual_price: '300000',
                trial_days: '14',
                max_invoices_per_month: '100',
                max_users: '5',
                max_customers: '200',
                max_ai_queries_per_month: '100',
              });
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Plan
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3 text-right">Monthly</th>
                <th className="px-4 py-3 text-right">6 Months</th>
                <th className="px-4 py-3 text-right">12 Months</th>
                <th className="px-4 py-3">Limits (Inv / Users / Cust / AI)</th>
                <th className="px-4 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="font-mono text-xs text-slate-400">{p.code}</p>
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                    {formatMoney(p.monthly_price, p.currency)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                    {formatMoney(p.semi_annual_price ?? p.monthly_price * 6, p.currency)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                    {formatMoney(p.annual_price, p.currency)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {p.max_invoices_per_month ?? '∞'} / {p.max_users ?? '∞'} / {p.max_customers ?? '∞'} /{' '}
                    {p.max_ai_queries_per_month ?? '∞'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `Edit ${editing.name}` : 'Create Plan'} size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Code" required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />
            <Input label="Name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <Input label="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          <div className="grid gap-4 sm:grid-cols-4">
            <Input label="Monthly Price" type="number" value={form.monthly_price} onChange={(e) => setForm((f) => ({ ...f, monthly_price: e.target.value }))} />
            <Input label="6 Months Price" type="number" value={form.semi_annual_price} onChange={(e) => setForm((f) => ({ ...f, semi_annual_price: e.target.value }))} />
            <Input label="12 Months Price" type="number" value={form.annual_price} onChange={(e) => setForm((f) => ({ ...f, annual_price: e.target.value }))} />
            <Input label="Trial Days" type="number" value={form.trial_days} onChange={(e) => setForm((f) => ({ ...f, trial_days: e.target.value }))} />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Input label="Max Inv/Mo (blank=∞)" type="number" value={form.max_invoices_per_month} onChange={(e) => setForm((f) => ({ ...f, max_invoices_per_month: e.target.value }))} />
            <Input label="Max Users" type="number" value={form.max_users} onChange={(e) => setForm((f) => ({ ...f, max_users: e.target.value }))} />
            <Input label="Max Customers" type="number" value={form.max_customers} onChange={(e) => setForm((f) => ({ ...f, max_customers: e.target.value }))} />
            <Input label="Max AI/Mo" type="number" value={form.max_ai_queries_per_month} onChange={(e) => setForm((f) => ({ ...f, max_ai_queries_per_month: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saveMut.isPending}>Save Plan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdminSubscriptionsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: subs = [], isLoading } = useQuery({
    queryKey: ['admin_subscriptions'],
    queryFn: listAllSubscriptionsAdmin,
  });
  const { data: transactions = [] } = useQuery({
    queryKey: ['admin_payment_transactions'],
    queryFn: listPaymentTransactionsAdmin,
  });

  const pendingPayments = transactions.filter((t) => t.status === 'pending');

  const verifyMut = useMutation({
    mutationFn: adminVerifyPayment,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['admin_payment_transactions'] });
      qc.invalidateQueries({ queryKey: ['admin_subscriptions'] });
      toast({
        variant: vars.approve ? 'success' : 'info',
        title: vars.approve ? 'Payment approved & subscription activated!' : 'Payment rejected',
      });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Verification failed', message: err.message }),
  });

  const updateMut = useMutation({
    mutationFn: adminUpdateSubscription,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_subscriptions'] });
      toast({ variant: 'success', title: 'Subscription updated & audit logged' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Update failed', message: err.message }),
  });

  if (isLoading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tenant Subscriptions & Payment Verification"
        description="Verify submitted onboarding/renewal payments, activate periods (+1 Mo, +6 Mo, +12 Mo), or expire accounts."
      />

      {/* Pending Payment Verifications Queue */}
      <Card className="overflow-hidden border-amber-200">
        <CardHeader
          title={`Pending Payment Verifications (${pendingPayments.length})`}
          description="Businesses awaiting Super-Admin verification before their Unlimited workspace activates."
        />
        {pendingPayments.length === 0 ? (
          <CardBody className="text-xs text-slate-500">
            No pending payment submissions right now.
          </CardBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-amber-50/70 text-xs font-semibold text-slate-700">
                <tr>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Cycle &amp; Method</th>
                  <th className="px-4 py-3">Reference ID</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingPayments.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{tx.business?.name || 'Business'}</p>
                      <p className="text-xs text-slate-500">
                        {String(tx.metadata?.payer_phone || tx.business?.phone || tx.business?.email || '')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">
                      <div>{String(tx.metadata?.billing_cycle || 'monthly').replace(/_/g, ' ')}</div>
                      <div className="text-slate-500">{tx.provider.replace(/_/g, ' ')}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-navy-900">
                      {tx.provider_reference || '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-bold tabular-nums text-emerald-700">
                      {formatMoney(tx.amount, tx.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          loading={verifyMut.isPending}
                          onClick={() => verifyMut.mutate({ transactionId: tx.id, approve: true })}
                        >
                          Approve &amp; Activate
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          loading={verifyMut.isPending}
                          onClick={() =>
                            verifyMut.mutate({
                              transactionId: tx.id,
                              approve: false,
                              reason: 'Reference could not be verified',
                            })
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Plan &amp; Cycle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Period End</th>
                <th className="px-4 py-3 text-right">Super-Admin Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{s.business?.name || '—'}</td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{s.plan?.name}</div>
                    <div className="capitalize text-slate-500">{s.billing_cycle.replace(/_/g, ' ')}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusBadgeVariant(s.status)}>{formatStatusLabel(s.status)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(s.current_period_end)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={updateMut.isPending}
                        onClick={() =>
                          updateMut.mutate({
                            subscriptionId: s.id,
                            status: 'active',
                            billingCycle: 'monthly',
                            extendMonths: 1,
                          })
                        }
                      >
                        +1 Mo
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={updateMut.isPending}
                        onClick={() =>
                          updateMut.mutate({
                            subscriptionId: s.id,
                            status: 'active',
                            billingCycle: 'semi_annual',
                            extendMonths: 6,
                          })
                        }
                      >
                        +6 Mo
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={updateMut.isPending}
                        onClick={() =>
                          updateMut.mutate({
                            subscriptionId: s.id,
                            status: 'active',
                            billingCycle: 'annual',
                            extendMonths: 12,
                          })
                        }
                      >
                        +12 Mo
                      </Button>
                      {s.status !== 'expired' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          loading={updateMut.isPending}
                          onClick={() =>
                            updateMut.mutate({
                              subscriptionId: s.id,
                              status: 'expired',
                            })
                          }
                        >
                          Expire
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function AdminSupportPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [reply, setReply] = useState('');

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['admin_tickets'],
    queryFn: () => listSupportTickets(),
  });
  const { data: replies = [] } = useQuery({
    queryKey: ['admin_ticket_replies', selected?.id],
    queryFn: () => listTicketReplies(selected!.id),
    enabled: Boolean(selected?.id),
  });

  const replyMut = useMutation({
    mutationFn: () => addTicketReply(selected!.id, user!.id, reply, true),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin_ticket_replies', selected?.id] });
      setReply('');
      toast({ variant: 'success', title: 'Admin reply posted' });
    },
  });

  const updateStatus = async (status: SupportTicket['status']) => {
    if (!selected) return;
    await supabase.from('support_tickets').update({ status }).eq('id', selected.id);
    qc.invalidateQueries({ queryKey: ['admin_tickets'] });
    setSelected({ ...selected, status });
    toast({ variant: 'info', title: `Ticket marked ${status}` });
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader title="Platform Support Queue" description="Respond to customer support tickets across all tenants." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="divide-y divide-slate-100">
          {tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t)}
              className={`block w-full p-4 text-left hover:bg-slate-50 ${selected?.id === t.id ? 'bg-blue-50/50' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-slate-900">{t.subject}</p>
                <Badge variant={statusBadgeVariant(t.status)}>{formatStatusLabel(t.status)}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {t.business?.name || 'No business'} • {t.profile?.email}
              </p>
            </button>
          ))}
        </Card>

        <Card className="lg:col-span-2">
          {selected ? (
            <>
              <CardHeader
                title={selected.subject}
                description={selected.description}
                action={
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => updateStatus('in_progress')}>In Progress</Button>
                    <Button size="sm" onClick={() => updateStatus('resolved')}>Resolve</Button>
                  </div>
                }
              />
              <CardBody className="space-y-3">
                {replies.map((r) => (
                  <div key={r.id} className="rounded border border-slate-200 p-3 text-xs">
                    <p className="font-semibold">{r.is_admin_reply ? 'Admin' : r.profile?.email}</p>
                    <p className="mt-1">{r.message}</p>
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (reply.trim()) replyMut.mutate();
                  }}
                  className="flex gap-2 pt-2"
                >
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Write official support reply..."
                    className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                  <Button type="submit" loading={replyMut.isPending}>Reply</Button>
                </form>
              </CardBody>
            </>
          ) : (
            <CardBody className="py-12 text-center text-sm text-slate-500">Select a ticket to respond.</CardBody>
          )}
        </Card>
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin_audit_logs'],
    queryFn: () => listAuditLogs(),
  });
  if (isLoading) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Platform Audit Logs" description="Immutable security and operational event history." />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-slate-500">{formatDate(l.created_at, 'dd MMM yyyy HH:mm')}</td>
                  <td className="px-4 py-2.5 font-medium">{l.actor?.email || 'System'}</td>
                  <td className="px-4 py-2.5 font-mono text-navy-900">{l.action}</td>
                  <td className="px-4 py-2.5">{l.entity_type}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                    {JSON.stringify(l.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
