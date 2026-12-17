import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import http, { getErrorMessage } from "../api/http";

export default function TicketCreatePage() {
  const [values, setValues] = useState({ title: "", description: "", category: "Technical", priority: "Medium", service: "", environment: "Production", errorDetails: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await http.post("/tickets", values);
      navigate(`/tickets/${data.data.ticket._id}`);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/tickets" className="text-sm font-semibold text-indigo-700 hover:underline">← Back to tickets</Link>
      <h1 className="mt-4 text-3xl font-bold text-slate-900">Report incident</h1>
      <p className="mt-2 text-sm text-slate-500">Describe observed symptoms. Remove passwords, tokens and credentials from logs.</p>
      <form onSubmit={submit} className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="block text-sm font-medium text-slate-700">Title
          <input required minLength={3} maxLength={160} value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Service/component
          <input required minLength={1} maxLength={120} value={values.service} onChange={(event) => setValues({ ...values, service: event.target.value })} placeholder="e.g. Order API" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Description
          <textarea required minLength={10} maxLength={10000} rows={6} value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Category
            <select value={values.category} onChange={(event) => setValues({ ...values, category: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option>Account</option><option>Billing</option><option>Technical</option><option>Other</option></select>
          </label>
          <label className="block text-sm font-medium text-slate-700">Priority
            <select value={values.priority} onChange={(event) => setValues({ ...values, priority: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select>
          </label>
          <label className="block text-sm font-medium text-slate-700">Environment
            <select value={values.environment} onChange={(event) => setValues({ ...values, environment: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option>Development</option><option>Staging</option><option>Production</option></select>
          </label>
        </div>
        <label className="block text-sm font-medium text-slate-700">Error message or log excerpt (optional)
          <textarea maxLength={5000} rows={4} value={values.errorDetails} onChange={(event) => setValues({ ...values, errorDetails: event.target.value })} placeholder="Paste a sanitized error signature only…" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        </label>
        <button disabled={busy} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy ? "Submitting…" : "Submit ticket"}</button>
      </form>
    </div>
  );
}
