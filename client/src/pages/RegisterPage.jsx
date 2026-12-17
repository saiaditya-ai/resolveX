import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AuthFrame } from "./LoginPage";
import { useAuth } from "../app/AuthContext";
import { getErrorMessage } from "../api/http";

export default function RegisterPage() {
  const { user, register } = useAuth();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  if (user) return <Navigate to="/dashboard" replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await register(values);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Create your account" subtitle="Register as a customer to get support.">
      <form className="space-y-4" onSubmit={submit}>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
        <label className="block text-sm font-medium text-slate-700">Full name
          <input required maxLength={100} autoComplete="name" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Email
          <input required type="email" autoComplete="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">Password
          <input required type="password" minLength={10} maxLength={72} autoComplete="new-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          <span className="mt-1 block text-xs text-slate-500">10–72 characters; UTF-8 passwords must not exceed 72 bytes.</span>
        </label>
        <button disabled={busy} className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{busy ? "Creating account…" : "Create account"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">Already registered? <Link to="/login" className="font-semibold text-indigo-700 hover:underline">Sign in</Link></p>
    </AuthFrame>
  );
}
