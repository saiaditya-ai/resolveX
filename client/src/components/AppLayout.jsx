import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Headset, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../app/AuthContext";

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"}`;

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate("/login");
    } catch {
      setLogoutError("Could not sign out. Please try again.");
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2 font-bold text-slate-900">
            <span className="rounded-lg bg-indigo-600 p-2 text-white"><Headset size={18} /></span>
            <span>ResolveIQ</span>
          </Link>
          <button className="rounded-lg p-2 text-slate-600 md:hidden" aria-label="Toggle navigation" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav className={`${menuOpen ? "flex" : "hidden"} absolute left-0 right-0 top-[57px] z-10 flex-col gap-1 border-b bg-white p-3 md:static md:flex md:flex-row md:border-0 md:p-0`}>
            <NavLink to="/dashboard" className={navClass} onClick={() => setMenuOpen(false)}>Overview</NavLink>
            <NavLink to="/assistant" className={navClass} onClick={() => setMenuOpen(false)}>AI Assistant</NavLink>
            <NavLink to="/tickets" className={navClass} onClick={() => setMenuOpen(false)}>Incidents</NavLink>
            <NavLink to="/memory" className={navClass} onClick={() => setMenuOpen(false)}>Memory</NavLink>
            {user?.role === "Customer" && <NavLink to="/tickets/new" className={navClass} onClick={() => setMenuOpen(false)}>Report incident</NavLink>}
            {user?.role === "Admin" && <NavLink to="/admin/agents" className={navClass} onClick={() => setMenuOpen(false)}>Agents</NavLink>}
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-3 md:hidden">
              <span className="text-sm text-slate-600">{user?.name} · {user?.role}</span>
              <button onClick={handleLogout} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">Sign out</button>
            </div>
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.role}</p>
            </div>
            <button onClick={handleLogout} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" aria-label="Sign out"><LogOut size={17} /></button>
          </div>
        </div>
      </header>
      {logoutError && <p className="mx-auto max-w-7xl px-6 pt-3 text-sm text-red-700" role="alert">{logoutError}</p>}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white px-6 py-5 text-center text-xs text-slate-500">ResolveIQ · Incident response with memory.</footer>
    </div>
  );
}
