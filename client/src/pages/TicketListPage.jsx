import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import http, { getErrorMessage } from "../api/http";
import { useAuth } from "../app/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";

const statuses = ["", "Open", "In Progress", "Resolved", "Closed"];
const priorities = ["", "Low", "Medium", "High", "Critical"];
const categories = ["", "Account", "Billing", "Technical", "Other"];

export default function TicketListPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ q: "", status: "", priority: "", category: "" });
  const [query, setQuery] = useState(filters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ tickets: [], meta: { pages: 0, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setQuery(filters), 250);
    return () => clearTimeout(timer);
  }, [filters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = { page, limit: 20, sortBy: "updatedAt", sortOrder: "desc" };
    Object.entries(query).forEach(([key, value]) => { if (value) params[key] = value; });
    http.get("/tickets", { params })
      .then(({ data }) => { if (active) { setResult({ tickets: data.data.tickets, meta: data.meta }); setError(""); } })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, query]);

  function updateFilter(event) {
    setPage(1);
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-indigo-700">{user.role} workspace</p><h1 className="mt-1 text-3xl font-bold text-slate-900">Tickets</h1><p className="mt-2 text-sm text-slate-500">{result.meta.total} tickets in your view</p></div>{user.role === "Customer" && <Link to="/tickets/new" className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Create ticket</Link>}</div>
      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Ticket filters">
        <label className="relative block text-xs font-semibold text-slate-600">Search title or ID
          <Search className="absolute left-3 top-8 text-slate-400" size={16} />
          <input name="q" value={filters.q} onChange={updateFilter} placeholder="Search tickets…" className="mt-1.5 w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm font-normal focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        {[
          ["status", "Status", statuses],
          ["priority", "Priority", priorities],
          ["category", "Category", categories],
        ].map(([name, label, options]) => <label key={name} className="block text-xs font-semibold text-slate-600">{label}
          <select name={name} value={filters[name]} onChange={updateFilter} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100">
            {options.map((option) => <option key={option || "all"} value={option}>{option || `All ${name === "status" ? "statuses" : `${label.toLowerCase()}s`}`}</option>)}
          </select>
        </label>)}
      </section>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingState label="Loading tickets…" /> : result.tickets.length === 0 ? <EmptyState>No tickets match these filters.</EmptyState> : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="divide-y divide-slate-100">{result.tickets.map((ticket) => <Link key={ticket._id} to={`/tickets/${ticket._id}`} className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50 sm:px-5"><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="truncate font-semibold text-slate-900">{ticket.title}</p><span className="shrink-0 text-xs text-slate-400">#{ticket._id.slice(-8)}</span></div><p className="mt-1 text-sm text-slate-500">{ticket.category}{user.role !== "Customer" && ticket.createdBy?.name ? ` · ${ticket.createdBy.name}` : ""}</p></div><div className="flex flex-wrap items-center gap-2"><StatusBadge value={ticket.priority} /><StatusBadge value={ticket.status} /></div></Link>)}</div>
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm"><span className="text-slate-500">Page {page} of {Math.max(result.meta.pages, 1)}</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-md border px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page >= result.meta.pages} onClick={() => setPage((value) => value + 1)} className="rounded-md border px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
        </div>
      )}
    </div>
  );
}
