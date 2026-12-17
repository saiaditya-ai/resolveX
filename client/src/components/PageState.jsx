export function LoadingState({ label = "Loading…" }) {
  return <p className="py-12 text-center text-sm text-slate-500" role="status">{label}</p>;
}

export function ErrorState({ message }) {
  return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{message}</div>;
}

export function EmptyState({ children }) {
  return <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">{children}</div>;
}
