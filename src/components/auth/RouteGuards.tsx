import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner, Alert } from '@/components/ui/Feedback';
import type { PermissionKey } from '@/types/database';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying your Mac-Invoice session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function RequireBusiness() {
  const { activeBusiness, activeSubscription, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Loading workspace..." />
      </div>
    );
  }

  if (!activeBusiness) {
    return <Navigate to="/onboarding" replace />;
  }

  if (activeBusiness.is_suspended) {
    return (
      <div className="mx-auto mt-20 max-w-lg px-4">
        <Alert variant="error" title="Business Account Suspended">
          This business workspace ({activeBusiness.name}) is currently suspended.
          {activeBusiness.suspension_reason ? ` Reason: ${activeBusiness.suspension_reason}.` : ''}{' '}
          Please contact MacTech Digital support to resolve this issue.
        </Alert>
      </div>
    );
  }

  if (activeSubscription?.status === 'pending_verification') {
    return <Navigate to="/pending-verification" replace />;
  }

  return <Outlet />;
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: React.ReactNode;
}) {
  const { can } = useAuth();
  if (!can(permission)) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <Alert variant="warning" title="Access Restricted">
          Your current business role does not have permission (<code>{permission}</code>) to access
          this section. Contact your Business Owner or Administrator if you need access.
        </Alert>
      </div>
    );
  }
  return <>{children}</>;
}

export function RequireSuperAdmin() {
  const { user, profile, isSuperAdmin, loading } = useAuth();

  if (loading || (user && !profile)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying platform administrator access..." />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!isSuperAdmin) return <Navigate to="/app/dashboard" replace />;

  return <Outlet />;
}
