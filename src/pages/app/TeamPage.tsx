import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Copy } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  inviteTeamMember,
  listInvitations,
  listTeamMembers,
  updateMemberRoleOrStatus,
} from '@/services/platformService';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/permissions';
import { formatDate } from '@/lib/utils';
import type { RoleKey } from '@/types/database';
import { PageHeader, LoadingSpinner } from '@/components/ui/Feedback';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, statusBadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input, Select } from '@/components/ui/FormControls';
import { useToast } from '@/components/ui/Toast';

export function TeamPage() {
  const qc = useQueryClient();
  const { user, activeBusiness, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleKey>('sales');

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['team', businessId],
    queryFn: () => listTeamMembers(businessId),
    enabled: Boolean(businessId),
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ['invitations', businessId],
    queryFn: () => listInvitations(businessId),
    enabled: Boolean(businessId) && can('team.manage'),
  });

  const inviteMut = useMutation({
    mutationFn: () => inviteTeamMember(businessId, email, role, user!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invitations', businessId] });
      setInviteOpen(false);
      setEmail('');
      toast({ variant: 'success', title: 'Invitation created' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Invitation failed', message: err.message }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: { role?: RoleKey; status?: 'active' | 'suspended' | 'removed' } }) =>
      updateMemberRoleOrStatus(businessId, id, updates),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['team', businessId] });
      toast({ variant: 'success', title: 'Team member updated' });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Update failed', message: err.message }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Role-Based Access"
        description="Invite employees and assign strict permissions enforced at both UI and PostgreSQL RLS layers."
        actions={
          can('team.manage') ? (
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" /> Invite Team Member
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader title={`Active Team Members (${members.length})`} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{m.profile?.full_name || 'User'}</p>
                      <p className="text-xs text-slate-500">{m.profile?.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {ROLE_LABELS[m.role]}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(m.status)}>{m.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(m.joined_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {can('team.manage') && m.user_id !== user?.id && m.role !== 'owner' ? (
                        <div className="inline-flex items-center gap-2">
                          <select
                            value={m.role}
                            onChange={(e) =>
                              updateMut.mutate({ id: m.id, updates: { role: e.target.value as RoleKey } })
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {(['admin', 'accountant', 'sales', 'viewer'] as RoleKey[]).map((r) => (
                              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                            ))}
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateMut.mutate({
                                id: m.id,
                                updates: { status: m.status === 'active' ? 'suspended' : 'active' },
                              })
                            }
                          >
                            {m.status === 'active' ? 'Suspend' : 'Activate'}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {invitations.length > 0 ? (
        <Card>
          <CardHeader title="Pending & Past Invitations" />
          <CardBody className="space-y-2">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-slate-900">{inv.email}</span>{' '}
                  <span className="text-slate-500">({ROLE_LABELS[inv.role]})</span>
                </div>
                <div className="flex items-center gap-2">
                  {inv.status === 'pending' ? (
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/register?email=${encodeURIComponent(inv.email)}`;
                        navigator.clipboard.writeText(url);
                        toast({
                          variant: 'info',
                          title: 'Invite link copied',
                          message: 'Share this link so your employee can register and join automatically.',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3 w-3" /> Copy Invite Link
                    </button>
                  ) : null}
                  <Badge variant={statusBadgeVariant(inv.status)}>{inv.status}</Badge>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Role Permission Guide" />
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(ROLE_LABELS) as RoleKey[]).map((r) => (
            <div key={r} className="rounded-md border border-slate-200 p-3">
              <p className="text-xs font-semibold text-navy-900">{ROLE_LABELS[r]}</p>
              <p className="mt-1 text-xs text-slate-500">{ROLE_DESCRIPTIONS[r]}</p>
            </div>
          ))}
        </CardBody>
      </Card>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Employee" size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            inviteMut.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Employee Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@company.co.tz"
          />
          <Select
            label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value as RoleKey)}
            options={[
              { value: 'admin', label: 'Administrator' },
              { value: 'accountant', label: 'Accountant' },
              { value: 'sales', label: 'Sales Staff' },
              { value: 'viewer', label: 'Viewer (Read-Only)' },
            ]}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit" loading={inviteMut.isPending}>Send Invitation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
