import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ roles }) {
  const { user, loading, error } = useAuth();
  const location = useLocation();

  if (loading) return <div className="p-8 text-slate-600" role="status">Loading your workspace…</div>;
  if (!user && error) return <main className="mx-auto max-w-lg p-8 text-center"><p role="alert" className="text-sm text-red-700">{error}</p><button onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Retry</button></main>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
