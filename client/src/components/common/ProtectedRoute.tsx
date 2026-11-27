import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Role } from '../../types';
import { AccessDeniedPage } from '../../pages/AccessDeniedPage';

interface ProtectedRouteProps {
  allowedRoles?: Role[];
  requireApprovedVendor?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  requireApprovedVendor = false,
}) => {
  const { user, token, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-slate-500 font-medium">Verifying authentication...</span>
        </div>
      </div>
    );
  }

  // Not authenticated at all -> redirect to /login
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // Authenticated, but role not authorized -> show 403 Access Denied
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <AccessDeniedPage />;
  }

  // Vendor not approved yet
  if (
    requireApprovedVendor &&
    user.role === 'VENDOR' &&
    user.vendor?.approvalStatus !== 'APPROVED'
  ) {
    return <Navigate to="/vendor/onboarding" replace />;
  }

  return <Outlet />;
};
