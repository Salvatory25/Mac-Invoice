import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Crown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getBusinessSubscription,
  listSubscriptionPlans,
  updateBusinessSubscriptionPlan,
} from '@/services/platformService';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/utils';
import type { BillingCycle } from '@/types/database';
import { PageHeader, LoadingSpinner, Alert } from '@/components/ui/Feedback';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge, formatStatusLabel, statusBadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

export function SubscriptionPage() {
  const qc = useQueryClient();
  const { activeBusiness, can } = useAuth();
  const { toast } = useToast();
  const businessId = activeBusiness?.id ?? '';
  const [cycle, setCycle] = useState<BillingCycle>('monthly');

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ['subscription', businessId],
    queryFn: () => getBusinessSubscription(businessId),
    enabled: Boolean(businessId),
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['subscription_plans'],
    queryFn: () => listSubscriptionPlans(false),
  });

  const switchMut = useMutation({
    mutationFn: (planId: string) => updateBusinessSubscriptionPlan(businessId, planId, cycle),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subscription', businessId] });
      toast({
        variant: 'success',
        title: 'Plan selection updated',
        message: 'Paid renewals require verified mobile money or card payment confirmation via backend webhook.',
      });
    },
    onError: (err: Error) => toast({ variant: 'error', title: 'Update failed', message: err.message }),
  });

  if (subLoading || plansLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription & Billing"
        description="Manage your Mac-Invoice SaaS plan, entitlements, and billing cycle."
      />

      {subscription ? (
        <Card>
          <CardHeader
            title={`Current Plan: ${subscription.plan?.name ?? 'Starter'}`}
            description={`Billing cycle: ${subscription.billing_cycle} • Period ends ${formatDate(subscription.current_period_end)}`}
            action={
              <Badge variant={statusBadgeVariant(subscription.status)}>
                {formatStatusLabel(subscription.status)}
              </Badge>
            }
          />
          <CardBody className="grid gap-4 sm:grid-cols-4 text-xs">
            <div className="rounded-md bg-slate-50 p-3">
              <p className="text-slate-500">Invoices / Month</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {subscription.plan?.max_invoices_per_month ?? 'Unlimited'}
              </p>
            </div>
            <div className="rounded-md bg-slate-50 p-3">
              <p className="text-slate-500">Team Users</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {subscription.plan?.max_users ?? 'Unlimited'}
              </p>
            </div>
            <div className="rounded-md bg-slate-50 p-3">
              <p className="text-slate-500">Customers</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {subscription.plan?.max_customers ?? 'Unlimited'}
              </p>
            </div>
            <div className="rounded-md bg-slate-50 p-3">
              <p className="text-slate-500">Mac-Invoice AI Queries / Mo</p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {subscription.plan?.max_ai_queries_per_month ?? 'Unlimited'}
              </p>
            </div>
          </CardBody>
        </Card>
      ) : null}

      <Alert variant="info" title="Tanzania & East Africa Payment Gateway Architecture">
        Subscription prices are loaded dynamically from the database. Automated Mobile Money (M-Pesa,
        Tigo Pesa, Airtel Money) and Card checkout activates once MacTech Digital configures the
        payment gateway API and webhook secret in Supabase Edge Functions.
      </Alert>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {(
          [
            ['monthly', 'Monthly (1 Month)'],
            ['semi_annual', '6 Months'],
            ['annual', '12 Months'],
          ] as Array<[BillingCycle, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setCycle(key)}
            className={`rounded-md px-4 py-2 text-xs font-semibold ${
              cycle === key
                ? 'bg-navy-900 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-1">
        {plans.map((plan) => {
          const isCurrent =
            subscription?.plan_id === plan.id && subscription?.billing_cycle === cycle;
          const price =
            cycle === 'monthly'
              ? plan.monthly_price
              : cycle === 'semi_annual'
                ? plan.semi_annual_price || plan.monthly_price * 6
                : plan.annual_price || plan.monthly_price * 12;
          const periodSuffix =
            cycle === 'monthly' ? '/month' : cycle === 'semi_annual' ? '/6 months' : '/12 months';
          return (
            <Card
              key={plan.id}
              className="border-2 border-navy-900 shadow-md"
            >
              <CardBody className="flex h-full flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                    {isCurrent ? (
                      <Badge variant="navy">
                        <Crown className="mr-1 h-3 w-3" /> Active Cycle
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{plan.description}</p>
                  <p className="mt-4 text-3xl font-bold tabular-nums text-navy-900">
                    {formatMoney(price, plan.currency)}
                    <span className="text-xs font-normal text-slate-500">{periodSuffix}</span>
                  </p>
                  <ul className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      {plan.max_invoices_per_month ?? 'Unlimited'} invoices / month
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      {plan.max_users ?? 'Unlimited'} team users
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      {plan.max_customers ?? 'Unlimited'} customers
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      {plan.max_ai_queries_per_month ?? 'Unlimited'} Mac-Invoice AI queries / mo
                    </li>
                  </ul>
                </div>

                {can('subscription.manage') ? (
                  <Button
                    variant={isCurrent ? 'outline' : 'primary'}
                    disabled={isCurrent}
                    loading={switchMut.isPending}
                    onClick={() => switchMut.mutate(plan.id)}
                    className="w-full sm:w-auto"
                  >
                    {isCurrent
                      ? 'Current Billing Cycle'
                      : `Switch to ${cycle === 'monthly' ? 'Monthly' : cycle === 'semi_annual' ? '6 Months' : '12 Months'}`}
                  </Button>
                ) : null}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
