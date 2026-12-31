import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { listNotifications, markNotificationRead } from '@/services/platformService';
import { formatDate } from '@/lib/utils';
import { PageHeader, EmptyState, LoadingSpinner } from '@/components/ui/Feedback';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export function NotificationsPage() {
  const qc = useQueryClient();
  const { activeBusiness } = useAuth();
  const businessId = activeBusiness?.id ?? '';

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', businessId],
    queryFn: () => listNotifications(businessId),
    enabled: Boolean(businessId),
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', businessId] }),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Real-time alerts for payments received, overdue invoices, quotation approvals, and workspace events."
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up"
          description="You have no notifications yet. Events like recorded payments and quotation responses will appear here."
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
                n.is_read ? 'bg-white' : 'bg-blue-50/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  {!n.is_read ? <Badge variant="info">New</Badge> : null}
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatDate(n.created_at, 'dd MMM yyyy, HH:mm')}</p>
              </div>
              {!n.is_read ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => markReadMut.mutate(n.id)}
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark Read
                </Button>
              ) : null}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
