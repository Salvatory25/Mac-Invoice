import { cn } from '@/lib/utils';

export type BadgeVariant = 'neutral' | 'navy' | 'info' | 'success' | 'warning' | 'danger';

const badgeStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  navy: 'bg-navy-50 text-navy-900 border-navy-200',
  info: 'bg-blue-50 text-blue-700 border-blue-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize',
        badgeStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'paid':
    case 'confirmed':
    case 'accepted':
    case 'active':
    case 'delivered':
    case 'resolved':
    case 'applied':
    case 'converted':
      return 'success';
    case 'sent':
    case 'issued':
    case 'trialing':
    case 'dispatched':
    case 'in_progress':
      return 'info';
    case 'partially_paid':
    case 'pending':
    case 'grace_period':
    case 'past_due':
    case 'waiting_customer':
    case 'partially_refunded':
      return 'warning';
    case 'overdue':
    case 'cancelled':
    case 'rejected':
    case 'expired':
    case 'failed':
    case 'refunded':
    case 'suspended':
    case 'void':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}
