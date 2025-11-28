import { Navigate, useLocation } from "react-router-dom";
import { isAuthenticated, hasAnyRole } from "@/services/authz";
import type { Role } from "@/constants/roles";

type ProtectedRouteProps = {
  children: React.ReactNode;
  roles?: Role[];
  /**
   * Optional custom redirect when the user is authenticated but lacks privileges.
   * Defaults to "/403".
   */
  redirectTo?: string;
};

export default function ProtectedRoute({ children, roles, redirectTo }: ProtectedRouteProps) {
  const location = useLocation();

  // Not logged in -> send to login, preserve intended destination
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Logged in but missing required roles -> send to forbidden (or custom)
  if (roles && roles.length > 0 && !hasAnyRole(roles)) {
    return <Navigate to={redirectTo || "/403"} replace state={{ from: location }} />;
  }

  // Authorized
  return <>{children}</>;
}
