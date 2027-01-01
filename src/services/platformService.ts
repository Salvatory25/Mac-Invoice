import { supabase } from '@/lib/supabase';
import type {
  AuditLog,
  Business,
  BusinessMembership,
  Invitation,
  Notification,
  PaymentTransaction,
  RoleKey,
  Subscription,
  SubscriptionPlan,
  SupportReply,
  SupportTicket,
} from '@/types/database';

// --- NOTIFICATIONS & COMMUNICATIONS ---
export async function listNotifications(businessId: string): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as Notification[]) ?? [];
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw error;
}

export async function sendDocumentEmail(params: {
  businessId: string;
  to: string;
  subject: string;
  html: string;
  entityType: string;
  entityId: string;
}): Promise<{ status: string; message: string }> {
  const { data, error } = await supabase.functions.invoke('send-email', { body: params });
  if (error) throw error;
  return data;
}

export async function sendBusinessSms(params: {
  businessId: string;
  to: string;
  message: string;
  entityType?: string;
  entityId?: string;
}): Promise<{ status: string; message: string }> {
  const { data, error } = await supabase.functions.invoke('send-sms', { body: params });
  if (error) throw error;
  return data;
}

// --- TEAM & INVITATIONS ---
export async function listTeamMembers(businessId: string): Promise<BusinessMembership[]> {
  const { data, error } = await supabase
    .from('business_memberships')
    .select('*, profile:profiles!business_memberships_user_id_fkey(*)')
    .eq('business_id', businessId)
    .order('joined_at');
  if (error) throw error;
  return (data as BusinessMembership[]) ?? [];
}

export async function listInvitations(businessId: string): Promise<Invitation[]> {
  const { data, error } = await supabase
    .from('invitations')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Invitation[]) ?? [];
}

export async function inviteTeamMember(
  businessId: string,
  email: string,
  role: RoleKey,
  invitedBy: string
): Promise<Invitation> {
  const { data: ent } = await supabase.rpc('check_subscription_entitlement', {
    p_business_id: businessId,
    p_resource: 'users',
  });
  if (ent && ent.allowed === false) {
    throw new Error(
      `Team member limit reached on your ${ent.plan_name ?? 'current'} plan (${ent.current}/${ent.limit}). Upgrade your plan to invite more staff.`
    );
  }
  const { data, error } = await supabase
    .from('invitations')
    .insert({ business_id: businessId, email: email.trim().toLowerCase(), role, invited_by: invitedBy })
    .select()
    .single();
  if (error) throw error;
  return data as Invitation;
}

export async function updateMemberRoleOrStatus(
  businessId: string,
  membershipId: string,
  updates: { role?: RoleKey; status?: 'active' | 'suspended' | 'removed' }
): Promise<void> {
  const { error } = await supabase
    .from('business_memberships')
    .update(updates)
    .eq('id', membershipId)
    .eq('business_id', businessId);
  if (error) throw error;
}

// --- SUBSCRIPTIONS & PLANS ---
export async function listSubscriptionPlans(includeInactive = false): Promise<SubscriptionPlan[]> {
  let query = supabase.from('subscription_plans').select('*').order('sort_order');
  if (!includeInactive) query = query.eq('is_active', true);
  const { data, error } = await query;
  if (error) throw error;
  return (data as SubscriptionPlan[]) ?? [];
}

export async function getBusinessSubscription(businessId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, plan:subscription_plans(*)')
    .eq('business_id', businessId)
    .maybeSingle();
  if (error) throw error;
  return data as Subscription | null;
}

export async function updateBusinessSubscriptionPlan(
  businessId: string,
  planId: string,
  billingCycle: 'monthly' | 'semi_annual' | 'annual'
): Promise<Subscription> {
  const { data, error } = await supabase
    .from('subscriptions')
    .update({ plan_id: planId, billing_cycle: billingCycle })
    .eq('business_id', businessId)
    .select('*, plan:subscription_plans(*)')
    .single();
  if (error) throw error;
  return data as Subscription;
}

// --- SUPPORT TICKETS ---
export async function listSupportTickets(businessId?: string): Promise<SupportTicket[]> {
  let query = supabase
    .from('support_tickets')
    .select('*, business:businesses(name), profile:profiles(full_name, email)')
    .order('created_at', { ascending: false });
  if (businessId) query = query.eq('business_id', businessId);
  const { data, error } = await query;
  if (error) throw error;
  return (data as SupportTicket[]) ?? [];
}

export async function createSupportTicket(payload: {
  business_id: string | null;
  user_id: string;
  subject: string;
  category: SupportTicket['category'];
  priority: SupportTicket['priority'];
  description: string;
}): Promise<SupportTicket> {
  const { data, error } = await supabase.from('support_tickets').insert(payload).select().single();
  if (error) throw error;
  return data as SupportTicket;
}

export async function listTicketReplies(ticketId: string): Promise<SupportReply[]> {
  const { data, error } = await supabase
    .from('support_replies')
    .select('*, profile:profiles(full_name, email)')
    .eq('ticket_id', ticketId)
    .order('created_at');
  if (error) throw error;
  return (data as SupportReply[]) ?? [];
}

export async function addTicketReply(
  ticketId: string,
  userId: string,
  message: string,
  isAdminReply = false
): Promise<SupportReply> {
  const { data, error } = await supabase
    .from('support_replies')
    .insert({ ticket_id: ticketId, user_id: userId, message, is_admin_reply: isAdminReply })
    .select('*, profile:profiles(full_name, email)')
    .single();
  if (error) throw error;
  return data as SupportReply;
}

// --- SUPER ADMIN ---
export async function listAllUsersAdmin(): Promise<
  Array<{
    id: string;
    email: string;
    full_name: string | null;
    phone: string | null;
    is_super_admin: boolean;
    created_at: string;
    memberships?: Array<{ role: RoleKey; status: string; business?: { name: string } | null }>;
  }>
> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, email, full_name, phone, is_super_admin, created_at, memberships:business_memberships!business_memberships_user_id_fkey(role, status, business:businesses(name))'
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as Array<{
    id: string;
    email: string;
    full_name: string | null;
    phone: string | null;
    is_super_admin: boolean;
    created_at: string;
    memberships?: Array<{ role: RoleKey; status: string; business?: { name: string } | null }>;
  }>) ?? [];
}

export async function submitOnboardingPayment(params: {
  businessId: string;
  billingCycle: 'monthly' | 'semi_annual' | 'annual';
  paymentMethod: string;
  referenceNumber: string;
  payerPhone?: string;
  notes?: string;
}): Promise<PaymentTransaction> {
  const { data, error } = await supabase.rpc('submit_onboarding_payment', {
    p_business_id: params.businessId,
    p_billing_cycle: params.billingCycle,
    p_payment_method: params.paymentMethod,
    p_reference_number: params.referenceNumber,
    p_payer_phone: params.payerPhone || null,
    p_notes: params.notes || null,
  });
  if (error) throw error;
  return data as PaymentTransaction;
}

export async function listPaymentTransactionsAdmin(): Promise<PaymentTransaction[]> {
  const { data, error } = await supabase
    .from('payment_transactions')
    .select('*, business:businesses(name, email, phone)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as PaymentTransaction[]) ?? [];
}

export async function adminVerifyPayment(params: {
  transactionId: string;
  approve: boolean;
  reason?: string;
}): Promise<PaymentTransaction> {
  const { data, error } = await supabase.rpc('admin_verify_payment', {
    p_transaction_id: params.transactionId,
    p_approve: params.approve,
    p_reason: params.reason ?? null,
  });
  if (error) throw error;
  return data as PaymentTransaction;
}

export async function adminUpdateSubscription(params: {
  subscriptionId: string;
  status: Subscription['status'];
  billingCycle?: 'monthly' | 'semi_annual' | 'annual';
  extendMonths?: number;
}): Promise<Subscription> {
  const { data, error } = await supabase.rpc('admin_update_subscription', {
    p_subscription_id: params.subscriptionId,
    p_status: params.status,
    p_billing_cycle: params.billingCycle ?? null,
    p_extend_months: params.extendMonths ?? 0,
  });
  if (error) throw error;
  return data as Subscription;
}

export interface AdminBusinessRow extends Business {
  subscription?: {
    status: Subscription['status'];
    billing_cycle: Subscription['billing_cycle'];
    current_period_end: string;
  } | null;
}

export async function listAllBusinessesAdmin(): Promise<AdminBusinessRow[]> {
  const { data, error } = await supabase
    .from('businesses')
    .select('*, subscription:subscriptions(status, billing_cycle, current_period_end)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data as Array<Business & { subscription?: unknown }>) ?? []).map((row) => ({
    ...row,
    subscription: Array.isArray(row.subscription)
      ? ((row.subscription[0] as AdminBusinessRow['subscription']) ?? null)
      : ((row.subscription as AdminBusinessRow['subscription']) ?? null),
  }));
}

export async function adminApproveBusiness(businessId: string): Promise<Business> {
  const { data, error } = await supabase.rpc('admin_approve_business', {
    p_business_id: businessId,
  });
  if (error) throw error;
  return data as Business;
}

export async function adminDeleteBusiness(businessId: string, reason?: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_business', {
    p_business_id: businessId,
    p_reason: reason || null,
  });
  if (error) throw error;
}

export async function listAllSubscriptionsAdmin(): Promise<Subscription[]> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, plan:subscription_plans(*), business:businesses(name, country, default_currency)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Subscription[]) ?? [];
}

export async function toggleBusinessSuspension(
  businessId: string,
  suspend: boolean,
  reason: string | null,
  adminId: string
): Promise<void> {
  const { error } = await supabase
    .from('businesses')
    .update({ is_suspended: suspend, suspension_reason: suspend ? reason : null })
    .eq('id', businessId);
  if (error) throw error;

  await supabase.from('audit_logs').insert({
    business_id: businessId,
    actor_id: adminId,
    action: suspend ? 'admin.business_suspended' : 'admin.business_reactivated',
    entity_type: 'business',
    entity_id: businessId,
    metadata: { reason },
  });
}

export async function saveSubscriptionPlanAdmin(
  payload: Partial<SubscriptionPlan>,
  planId?: string
): Promise<SubscriptionPlan> {
  if (planId) {
    const { data, error } = await supabase
      .from('subscription_plans')
      .update(payload)
      .eq('id', planId)
      .select()
      .single();
    if (error) throw error;
    return data as SubscriptionPlan;
  }
  const { data, error } = await supabase
    .from('subscription_plans')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as SubscriptionPlan;
}

export async function listAuditLogs(businessId?: string): Promise<AuditLog[]> {
  let query = supabase
    .from('audit_logs')
    .select('*, actor:profiles(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(150);
  if (businessId) query = query.eq('business_id', businessId);
  const { data, error } = await query;
  if (error) throw error;
  return (data as AuditLog[]) ?? [];
}

// --- MAC-INVOICE AI ---
export async function askMacInvoiceAI(params: {
  businessId: string;
  question: string;
  language: 'en' | 'sw';
}): Promise<{
  answer: string;
  metrics: Record<string, unknown>;
  provider: string;
  disclaimer: string;
}> {
  const { data, error } = await supabase.functions.invoke('mac-invoice-ai', { body: params });
  if (error) throw error;
  return data;
}
