import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';

interface ProtectedRouteProps {
  children: ReactNode;
}

/** Guards dashboard routes with a valid Supabase session and profile role. */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading, role, roleLoading, roleError } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-soft p-6">
        <p className="max-w-lg rounded-2xl bg-white p-6 text-center text-ink-600 shadow-soft">
          The dashboard requires Supabase authentication. Configure Supabase to sign in with an admin or editor account.
        </p>
      </div>
    );
  }

  if (loading || (user && roleLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-soft">
        <div className="flex flex-col items-center gap-3 text-ink-500">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700" />
          <p className="text-sm">Checking session…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roleError) {
    return (
      <div role="alert" className="flex min-h-screen items-center justify-center bg-surface-soft p-6 text-center text-red-700">
        Unable to verify your dashboard role: {roleError}
      </div>
    );
  }

  if (role !== 'admin' && role !== 'editor') {
    return (
      <div role="alert" className="flex min-h-screen items-center justify-center bg-surface-soft p-6 text-center text-ink-600">
        Your account does not have an administrator or editor role.
      </div>
    );
  }

  return <>{children}</>;
}
