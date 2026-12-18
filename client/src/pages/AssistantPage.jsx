import { useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import http, { getErrorMessage } from "../api/http";

export default function AssistantPage() {
  const [values, setValues] = useState({ title: "", service: "", description: "", environment: "Production", errorDetails: "" });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const { data } = await http.post("/assistant/analyze", values);
      setResult(data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
      <section>
        <p className="text-sm font-medium text-indigo-700">ResolveIQ Assistant</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Investigate an incident</h1>
        <p className="mt-2 text-sm text-slate-500">Guidance combines live Hindsight recall with Groq analysis.</p>
        <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <label className="block text-sm font-medium text-slate-700">Incident title
            <input name="title" required minLength={3} maxLength={160} value={values.title} onChange={update} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Service/component
            <input name="service" required value={values.service} onChange={update} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Symptoms
            <textarea name="description" required minLength={10} rows={5} value={values.description} onChange={update} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-slate-700">Environment
              <select name="environment" value={values.environment} onChange={update} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option>Development</option><option>Staging</option><option>Production</option></select>
            </label>
          </div>
          <label className="block text-sm font-medium text-slate-700">Error signature (optional)
            <textarea name="errorDetails" maxLength={5000} rows={3} value={values.errorDetails} onChange={update} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Sparkles size={16} />{busy ? "Analyzing…" : "Analyze incident"}</button>
        </form>
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">AI guidance</h2>
          {result?.incidentId && (
            <Link to={`/tickets/${result.incidentId}`} className="text-sm font-semibold text-indigo-700 hover:underline">
              Open in Incidents →
            </Link>
          )}
        </div>
        {!result && <div className="mt-6 rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{busy ? "Retrieving memories and generating guidance…" : "Submit an incident to see evidence-based recommendations."}</div>}
        {result && <div className="mt-5 space-y-5">
          <div className="rounded-lg bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Likely diagnosis</p><p className="mt-2 text-sm leading-6 text-slate-800">{result.diagnosis}</p></div>
          <GuidanceList title="Likely causes" items={result.likelyCauses} />
          <GuidanceList title="Investigation steps" items={result.investigationSteps} />
          <GuidanceList title="Suggested remediation" items={result.suggestedRemediation} />
          <p className="text-sm text-slate-600"><span className="font-semibold">Confidence:</span> {result.confidence}</p>
          <div className="border-t border-slate-100 pt-4">
            <p className="text-sm font-semibold text-slate-800">{result.memoryUsed ? `Prior memories used: ${result.priorIncidentMatches.length}` : "No relevant Hindsight memories were retrieved"}</p>
            {result.priorIncidentMatches?.map((memory, index) => <article key={memory.id || index} className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3"><p className="text-xs font-medium text-indigo-700">{memory.id || "Memory reference"} · {memory.type || "memory"}</p><p className="mt-1 text-sm text-slate-700">{memory.text}</p></article>)}
          </div>
        </div>}
      </section>
    </div>
  );
}

function GuidanceList({ title, items }) {
  return <div><p className="text-sm font-semibold text-slate-800">{title}</p>{items?.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700">{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-1 text-sm text-slate-500">No items returned.</p>}</div>;
}
