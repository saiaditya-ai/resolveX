import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import http, { getErrorMessage } from "../../api/http";
import { ErrorState, LoadingState } from "../../components/PageState";

const initialForm = { name: "", email: "", password: "" };

export default function AdminAgentsPage() {
  const [agents, setAgents] = useState([]);
  const [values, setValues] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadAgents() {
    const { data } = await http.get("/users/agents");
    setAgents(data.data.agents);
  }

  useEffect(() => {
    let active = true;
    http.get("/users/agents")
      .then(({ data }) => { if (active) setAgents(data.data.agents); })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await http.post("/users/agents", values);
      setValues(initialForm);
      await loadAgents();
      setNotice("Agent account created. Share the temporary password through a secure channel.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header><p className="text-sm font-medium text-indigo-700">Administration</p><h1 className="mt-1 text-3xl font-bold text-slate-900">Support agents</h1><p className="mt-2 text-sm text-slate-500">Provision Agent accounts and review who can receive ticket assignments.</p></header>
      {error && <ErrorState message={error} />}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_1.2fr]">
        <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Create an Agent</h2>
          <label className="block text-sm font-medium text-slate-700">Name
            <input required maxLength={100} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Email
            <input required type="email" autoComplete="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Temporary password
            <input required type="password" minLength={10} maxLength={72} autoComplete="new-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </label>
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"><UserPlus size={16} />{busy ? "Creating…" : "Create Agent"}</button>
        </form>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Active agents <span className="font-normal text-slate-500">({agents.length})</span></h2>
          {loading ? <LoadingState label="Loading agents…" /> : agents.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No active Agents yet.</p> : <ul className="mt-4 divide-y divide-slate-100">{agents.map((agent) => <li key={agent._id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium text-slate-800">{agent.name}</p><p className="text-sm text-slate-500">{agent.email}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Active</span></li>)}</ul>}
        </section>
      </section>
    </div>
  );
}
