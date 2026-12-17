import { useEffect, useState } from "react";
import http, { getErrorMessage } from "../api/http";

export default function MemoryPage() {
  const [status, setStatus] = useState(null);
  const [query, setQuery] = useState("Database connection timeout in payment API");
  const [memories, setMemories] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    http.get("/memory/status").then(({ data }) => setStatus(data.data)).catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);

  async function recall(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await http.post("/memory/recall", { query });
      setMemories(data.data.memories);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-medium text-indigo-700">Hindsight</p><h1 className="mt-1 text-3xl font-bold text-slate-900">Memory Explorer</h1><p className="mt-2 max-w-2xl text-sm text-slate-500">Hindsight stores confirmed incident experiences and retrieves relevant past experiences for future incidents.</p></div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatusCard label="Integration" value={status?.configured ? "Configured" : "Not configured"} />
        <StatusCard label="Memory bank" value={status?.bankId || "Not set"} />
        <StatusCard label="Source" value="Live Hindsight recall" />
      </section>
      <form onSubmit={recall} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="block text-sm font-semibold text-slate-700">Recall memories
          <textarea required minLength={3} maxLength={5000} rows={3} value={query} onChange={(event) => setQuery(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
        </label>
        <button disabled={busy} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Recalling…" : "Recall memories"}</button>
      </form>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Recall results</h2>
        {memories.length === 0 ? <p className="mt-4 text-sm text-slate-500">No memories returned. Confirmed resolutions will appear here after successful Hindsight retention.</p> : <div className="mt-4 space-y-3">{memories.map((memory, index) => <article key={memory.id || index} className="rounded-lg border border-slate-200 p-4"><p className="text-xs font-semibold text-indigo-700">{memory.id || "Memory reference"} · {memory.type || "memory"}</p><p className="mt-2 text-sm leading-6 text-slate-700">{memory.text}</p></article>)}</div>}
      </section>
    </div>
  );
}

function StatusCard({ label, value }) {
  return <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 break-all text-sm font-semibold text-slate-900">{value}</p></article>;
}
