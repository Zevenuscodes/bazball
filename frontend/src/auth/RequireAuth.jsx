import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider.jsx";

export const RequireAuth = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-base-900 to-base-800">
        <div className="absolute inset-0 bg-radial-grid bg-[length:32px_32px] opacity-10" />
        <div className="relative z-10 flex min-h-screen items-center justify-center">
          <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Loading…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};
