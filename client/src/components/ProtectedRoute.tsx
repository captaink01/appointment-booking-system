import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    // Remember where the user was trying to go so Login can send them back
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}