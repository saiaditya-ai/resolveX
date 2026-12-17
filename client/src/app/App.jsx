import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import ProtectedRoute from "./ProtectedRoute";
import AppLayout from "../components/AppLayout";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";
import DashboardPage from "../pages/DashboardPage";
import TicketListPage from "../pages/TicketListPage";
import TicketCreatePage from "../pages/TicketCreatePage";
import TicketDetailPage from "../pages/TicketDetailPage";
import AdminAgentsPage from "../features/admin/AdminAgentsPage";
import AssistantPage from "../pages/AssistantPage";
import MemoryPage from "../pages/MemoryPage";

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-slate-600" role="status">Loading ResolveIQ…</div>;
  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}

function RouteTree() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/tickets" element={<TicketListPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/memory" element={<MemoryPage />} />
          <Route element={<ProtectedRoute roles={["Admin"]} />}>
            <Route path="/admin/agents" element={<AdminAgentsPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={["Customer"]} />}>
            <Route path="/tickets/new" element={<TicketCreatePage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteTree />
      </BrowserRouter>
    </AuthProvider>
  );
}
