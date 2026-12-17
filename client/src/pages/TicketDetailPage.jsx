import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Send } from "lucide-react";
import http, { getErrorMessage } from "../api/http";
import { useAuth } from "../app/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";

function activityText(activity) {
  if (activity.type === "created") return "created this ticket";
  if (activity.type === "status_changed") return `changed status from ${activity.from?.status} to ${activity.to?.status}`;
  if (activity.type === "assigned") return "assigned this ticket";
  if (activity.type === "reassigned") return "changed the ticket assignment";
  if (activity.type === "comment_added") return "added a comment";
  return "updated this ticket";
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [agents, setAgents] = useState([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resolution, setResolution] = useState({ outcome: "Resolved", rootCause: "", resolution: "", notes: "" });
  const [analysis, setAnalysis] = useState(null);
  const [analysisError, setAnalysisError] = useState("");

  const load = useCallback(async () => {
    const [ticketResponse, commentsResponse, activityResponse] = await Promise.all([
      http.get(`/tickets/${id}`),
      http.get(`/tickets/${id}/comments`),
      http.get(`/tickets/${id}/activity`),
    ]);
    setTicket(ticketResponse.data.data.ticket);
    setComments(commentsResponse.data.data.comments);
    setActivities(activityResponse.data.data.activities);
  }, [id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      http.get(`/tickets/${id}`),
      http.get(`/tickets/${id}/comments`),
      http.get(`/tickets/${id}/activity`),
    ])
      .then(([ticketResponse, commentsResponse, activityResponse]) => {
        if (!active) return;
        setTicket(ticketResponse.data.data.ticket);
        setComments(commentsResponse.data.data.comments);
        setActivities(activityResponse.data.data.activities);
      })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (user.role !== "Admin") return undefined;
    let active = true;
    http.get("/users/agents")
      .then(({ data }) => { if (active) setAgents(data.data.agents); })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); });
    return () => { active = false; };
  }, [user.role]);

  async function submitComment(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await http.post(`/tickets/${id}/comments`, { body });
      setBody("");
      await load();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(event) {
    const status = event.target.value;
    setBusy(true);
    setError("");
    try {
      await http.patch(`/tickets/${id}/status`, { status });
      await load();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function updateAssignment(event) {
    setBusy(true);
    setError("");
    try {
      const { data } = await http.patch(`/tickets/${id}/assignment`, {
        agentId: event.target.value || null,
      });
      setTicket(data.data.ticket);
      await load();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function analyzeIncident() {
    setBusy(true);
    setAnalysisError("");
    try {
      const { data } = await http.post("/assistant/analyze", { incidentId: id });
      setAnalysis(data.data);
    } catch (requestError) {
      setAnalysisError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function resolveIncident(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await http.post(`/tickets/${id}/resolve`, resolution);
      setTicket(data.data.ticket);
      await load();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading ticket…" />;
  if (error && !ticket) return <ErrorState message={error} />;
  if (!ticket) return <EmptyState>Ticket not found.</EmptyState>;

  return (
    <div className="space-y-6">
      <Link to="/tickets" className="text-sm font-semibold text-indigo-700 hover:underline">← Back to tickets</Link>
      {error && <ErrorState message={error} />}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ticket #{ticket._id.slice(-8)} · {ticket.category}</p><p className="mt-1 break-all font-mono text-[11px] text-slate-400">ID: {ticket._id}</p><h1 className="mt-2 text-2xl font-bold text-slate-900">{ticket.title}</h1></div>
          <div className="flex flex-wrap items-center gap-2"><StatusBadge value={ticket.priority} /><StatusBadge value={ticket.status} /></div>
        </div>
        <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-700">{ticket.description}</p>
        {(ticket.service || ticket.environment || ticket.errorDetails) && <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-3"><p><span className="font-semibold">Service:</span> {ticket.service || "General"}</p><p><span className="font-semibold">Environment:</span> {ticket.environment || "Not specified"}</p>{ticket.errorDetails && <p className="sm:col-span-3"><span className="font-semibold">Error:</span> <span className="break-words font-mono text-xs">{ticket.errorDetails}</span></p>}</div>}
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span>Created by {ticket.createdBy?.name}</span><span>Assigned to {ticket.assignedTo?.name || "Unassigned"}</span><span>Updated {new Date(ticket.updatedAt).toLocaleString()}</span>
        </div>
        {["Agent", "Admin"].includes(user.role) && <label className="mt-5 block max-w-xs text-sm font-medium text-slate-700">Update status
          <select disabled={busy} value={ticket.status} onChange={updateStatus} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
            {["Open", "In Progress", "Resolved", "Closed"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>}
        {user.role === "Admin" && <label className="mt-4 block max-w-xs text-sm font-medium text-slate-700">Assign to Agent
          <select disabled={busy} value={ticket.assignedTo?._id || ""} onChange={updateAssignment} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
            <option value="">Unassigned</option>
            {agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name} · {agent.email}</option>)}
          </select>
        </label>}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">AI incident guidance</h2><button disabled={busy} onClick={analyzeIncident} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Analyzing…" : "Analyze"}</button></div>
          {analysisError && <p className="mt-3 text-sm text-red-700">{analysisError}</p>}
          {analysis ? <div className="mt-4 space-y-3 text-sm text-slate-700"><p><span className="font-semibold">Diagnosis:</span> {analysis.diagnosis}</p><p><span className="font-semibold">Confidence:</span> {analysis.confidence}</p><p className="font-semibold">Prior memories: {analysis.memoryUsed ? analysis.priorIncidentMatches.length : "None retrieved"}</p>{analysis.priorIncidentMatches?.map((memory, index) => <article key={memory.id || index} className="rounded-lg bg-indigo-50 p-3"><p className="text-xs font-semibold text-indigo-700">{memory.id || "Memory reference"}</p><p className="mt-1">{memory.text}</p></article>)}</div> : <p className="mt-4 text-sm text-slate-500">Analyze this incident to recall Hindsight memories and request Groq guidance.</p>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Resolution</h2>
          {ticket.resolutionConfirmed ? <div className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800"><p className="font-semibold">Confirmed resolved</p><p className="mt-2"><span className="font-semibold">Root cause:</span> {ticket.rootCause}</p><p className="mt-1"><span className="font-semibold">Resolution:</span> {ticket.resolution}</p><p className="mt-2 text-xs">{ticket.hindsightRetained ? "Retained successfully in Hindsight." : "Not retained in Hindsight; integration or credentials may be unavailable."}</p></div> : <form onSubmit={resolveIncident} className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-slate-700">Outcome<select value={resolution.outcome} onChange={(event) => setResolution({ ...resolution, outcome: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"><option>Resolved</option><option>Not resolved</option></select></label>
            {resolution.outcome === "Resolved" && <><label className="block text-sm font-medium text-slate-700">Confirmed root cause<textarea required rows={3} value={resolution.rootCause} onChange={(event) => setResolution({ ...resolution, rootCause: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="block text-sm font-medium text-slate-700">Actual resolution steps<textarea required rows={4} value={resolution.resolution} onChange={(event) => setResolution({ ...resolution, resolution: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" /></label></>}
            <label className="block text-sm font-medium text-slate-700">Notes (optional)<textarea rows={2} value={resolution.notes} onChange={(event) => setResolution({ ...resolution, notes: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
            <button disabled={busy} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Submit resolution</button>
          </form>}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Conversation <span className="text-sm font-normal text-slate-500">({comments.length})</span></h2>
          <div className="mt-4 space-y-4">
            {comments.length === 0 ? <EmptyState>No comments yet. Start the conversation below.</EmptyState> : comments.map((comment) => <article key={comment._id} className="rounded-lg bg-slate-50 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{comment.author?.name} <span className="font-normal text-slate-500">· {comment.author?.role}</span></p><time className="text-xs text-slate-500">{new Date(comment.createdAt).toLocaleString()}</time></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{comment.body}</p></article>)}
          </div>
          <form onSubmit={submitComment} className="mt-5 border-t border-slate-100 pt-5">
            <label htmlFor="comment-body" className="text-sm font-semibold text-slate-700">Add a comment</label>
            <textarea id="comment-body" required maxLength={5000} rows={3} value={body} onChange={(event) => setBody(event.target.value)} className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" placeholder="Write a reply…" />
            <button disabled={busy} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"><Send size={15} />Send comment</button>
          </form>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Activity</h2>
          {activities.length === 0 ? <div className="mt-4"><EmptyState>No activity yet.</EmptyState></div> : <ol className="mt-5 space-y-5 border-l border-slate-200 pl-4">{activities.map((activity) => <li key={activity._id} className="relative"><span className="absolute -left-[21px] top-1 h-3 w-3 rounded-full border-2 border-white bg-indigo-500 ring-1 ring-indigo-200" /><p className="text-sm text-slate-700"><span className="font-semibold">{activity.actor?.name || "A user"}</span> {activityText(activity)}</p><time className="mt-1 block text-xs text-slate-500">{new Date(activity.createdAt).toLocaleString()}</time></li>)}</ol>}
        </section>
      </div>
    </div>
  );
}
