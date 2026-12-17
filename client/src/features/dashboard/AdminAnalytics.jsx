import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function DistributionChart({ title, rows }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <div className="mt-4 h-64" role="img" aria-label={`${title} chart`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ left: 10, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="value" width={95} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" fill="#4f46e5" radius={[0, 5, 5, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

export default function AdminAnalytics({ summary }) {
  return (
    <section className="grid gap-5 lg:grid-cols-2" aria-label="Platform ticket analytics">
      <DistributionChart title="Tickets by status" rows={summary.byStatus} />
      <DistributionChart title="Tickets by priority" rows={summary.byPriority} />
    </section>
  );
}
