import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CircleCheck, Clock3, Inbox, Plus } from "lucide-react";
import http, { getErrorMessage } from "../api/http";
import { useAuth } from "../app/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import AdminAnalytics from "../features/dashboard/AdminAnalytics";

const icons = [Inbox, Clock3, CircleCheck, Activity];
const labels = ["Total incidents", "Open incidents", "Resolved incidents", "Recurring incidents"];
const countKeys = ["total", "open", "resolved", "recurring"];

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([http.get("/dashboard/summary"), http.get("/tickets", { params: { limit: 5 } })])
      .then(([summaryResponse, ticketsResponse]) => {
        if (!active) return;
        setSummary(summaryResponse.data.data);
        setTickets(ticketsResponse.data.data.tickets);
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <LoadingState label="Loading your dashboard…" />;
  if (error) return <ErrorState message={error} />;
  const roleHeading = user.role === "Admin" ? "Operations overview" : user.role === "Agent" ? "Your assigned queue" : "Your support overview";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-medium text-indigo-700">{user.role} workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{roleHeading}</h1><p className="mt-2 text-sm text-slate-500">Here’s the latest activity across your support work.</p></div>
        {user.role === "Customer" && <Link to="/tickets/new" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={17} />Create ticket</Link>}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ticket totals">
        {labels.map((label, index) => {
          const Icon = icons[index];
          return <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm text-slate-500">{label}</span><Icon className="text-indigo-600" size={19} /></div><p className="mt-3 text-3xl font-bold text-slate-900">{summary.totals[countKeys[index]]}</p></article>;
        })}
      </section>

      {user.role === "Admin" && <AdminAnalytics summary={summary} />}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between"><h2 className="font-semibold text-slate-900">{user.role === "Customer" ? "Recent tickets" : "Queue"}</h2><Link to="/tickets" className="text-sm font-semibold text-indigo-700 hover:underline">View all</Link></div>
          {tickets.length === 0 ? <EmptyState>No tickets to show yet.</EmptyState> : <div className="divide-y divide-slate-100">{tickets.map((ticket) => <Link key={ticket._id} to={`/tickets/${ticket._id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:bg-slate-50"><div className="min-w-0"><p className="truncate font-medium text-slate-800">{ticket.title}</p><p className="mt-1 text-xs text-slate-500">#{ticket._id.slice(-8)} · {ticket.category}</p></div><div className="flex items-center gap-2"><StatusBadge value={ticket.priority} /><StatusBadge value={ticket.status} /></div></Link>)}</div>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Ticket distribution</h2>
          <p className="mt-1 text-xs text-slate-500">Counts for the tickets visible to your role.</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[["By status", summary.byStatus], ["By priority", summary.byPriority]].map(([heading, rows]) => <div key={heading}><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{heading}</h3><div className="space-y-3">{rows.map((row) => {
              const percent = summary.totals.total ? Math.round((row.count / summary.totals.total) * 100) : 0;
              return <div key={row.value}><div className="mb-1 flex justify-between text-xs"><span className="text-slate-600">{row.value}</span><span className="font-medium text-slate-800">{row.count}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${percent}%` }} /></div></div>;
            })}</div></div>)}
          </div>
        </section>
      </div>
      {user.role === "Agent" && <p className="text-sm text-slate-500">Only tickets assigned to you are included in these counts and the queue.</p>}
    </div>
  );
}
