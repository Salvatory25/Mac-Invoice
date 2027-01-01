import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { roleHasPermission } from '@/lib/permissions';
import type {
  Business,
  BusinessMembership,
  BusinessSettings,
  PermissionKey,
  Profile,
  RoleKey,
  Subscription,
} from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  memberships: BusinessMembership[];
  activeMembership: BusinessMembership | null;
  activeBusiness: Business | null;
  businessSettings: BusinessSettings | null;
  activeSubscription: Subscription | null;
  activeRole: RoleKey | null;
  isSuperAdmin: boolean;
  loading: boolean;
  isConfigured: boolean;
  switchBusiness: (businessId: string) => void;
  refreshContext: () => Promise<void>;
  can: (permission: PermissionKey) => boolean;
  signOut: () => Promise<void>;
}

const ACTIVE_BUSINESS_KEY = 'mac_invoice_active_business_id';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [memberships, setMemberships] = useState<BusinessMembership[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_BUSINESS_KEY) : null
  );
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings | null>(null);
  const [activeSubscription, setActiveSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const loadedUserIdRef = useRef<string | null>(null);

  const loadUserContext = useCallback(async (currentUser: User | null) => {
    if (!currentUser || !isSupabaseConfigured) {
      setProfile(null);
      setMemberships([]);
      setBusinessSettings(null);
      setLoading(false);
      return;
    }

    try {
      // Automatically accept any pending team invitations matching this user's verified email
      await supabase.rpc('accept_pending_invitations');

      const [{ data: profileData }, { data: membershipRows }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', currentUser.id).maybeSingle(),
        supabase
          .from('business_memberships')
          .select('*, business:businesses(*)')
          .eq('user_id', currentUser.id)
          .eq('status', 'active')
          .order('joined_at', { ascending: true }),
      ]);

      setProfile((profileData as Profile | null) ?? null);
      const validMemberships = ((membershipRows as BusinessMembership[] | null) ?? []).filter(
        (m) => Boolean(m.business)
      );
      setMemberships(validMemberships);

      const savedId = window.localStorage.getItem(ACTIVE_BUSINESS_KEY);
      const chosen =
        validMemberships.find((m) => m.business_id === savedId) ?? validMemberships[0] ?? null;

      if (chosen) {
        setActiveBusinessId(chosen.business_id);
        window.localStorage.setItem(ACTIVE_BUSINESS_KEY, chosen.business_id);
        const [{ data: settingsData }, { data: subData }] = await Promise.all([
          supabase
            .from('business_settings')
            .select('*')
            .eq('business_id', chosen.business_id)
            .maybeSingle(),
          supabase
            .from('subscriptions')
            .select('*, plan:subscription_plans(*)')
            .eq('business_id', chosen.business_id)
            .maybeSingle(),
        ]);
        setBusinessSettings((settingsData as BusinessSettings | null) ?? null);
        setActiveSubscription((subData as Subscription | null) ?? null);
      } else {
        setActiveBusinessId(null);
        setBusinessSettings(null);
        setActiveSubscription(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      loadedUserIdRef.current = data.session?.user?.id ?? null;
      loadUserContext(data.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      const nextUserId = nextSession?.user?.id ?? null;

      // Do NOT flip loading=true on token refreshes or same-user re-emissions,
      // which would unmount active forms/wizards (e.g. OnboardingPage, InvoiceEditorPage).
      if (event === 'TOKEN_REFRESHED') {
        return;
      }
      if (nextUserId && nextUserId === loadedUserIdRef.current) {
        return;
      }

      loadedUserIdRef.current = nextUserId;
      setLoading(true);
      loadUserContext(nextSession?.user ?? null);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  const switchBusiness = useCallback(
    async (businessId: string) => {
      setActiveBusinessId(businessId);
      window.localStorage.setItem(ACTIVE_BUSINESS_KEY, businessId);
      if (isSupabaseConfigured) {
        const [{ data: settingsData }, { data: subData }] = await Promise.all([
          supabase
            .from('business_settings')
            .select('*')
            .eq('business_id', businessId)
            .maybeSingle(),
          supabase
            .from('subscriptions')
            .select('*, plan:subscription_plans(*)')
            .eq('business_id', businessId)
            .maybeSingle(),
        ]);
        setBusinessSettings((settingsData as BusinessSettings | null) ?? null);
        setActiveSubscription((subData as Subscription | null) ?? null);
      }
    },
    []
  );

  const refreshContext = useCallback(async () => {
    const activeUser = session?.user ?? (await supabase.auth.getUser()).data.user;
    if (!activeUser) return;
    loadedUserIdRef.current = activeUser.id;
    await loadUserContext(activeUser);
  }, [session, loadUserContext]);

  const activeMembership = useMemo(
    () => memberships.find((m) => m.business_id === activeBusinessId) ?? memberships[0] ?? null,
    [memberships, activeBusinessId]
  );

  const activeBusiness = activeMembership?.business ?? null;
  const activeRole = activeMembership?.role ?? null;
  const isSuperAdmin = Boolean(profile?.is_super_admin);

  const can = useCallback(
    (permission: PermissionKey) => roleHasPermission(activeRole, permission),
    [activeRole]
  );

  const signOut = useCallback(async () => {
    window.localStorage.removeItem(ACTIVE_BUSINESS_KEY);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setMemberships([]);
    setActiveBusinessId(null);
    setBusinessSettings(null);
    setActiveSubscription(null);
  }, []);

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    profile,
    memberships,
    activeMembership,
    activeBusiness,
    businessSettings,
    activeSubscription,
    activeRole,
    isSuperAdmin,
    loading,
    isConfigured: isSupabaseConfigured,
    switchBusiness,
    refreshContext,
    can,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
