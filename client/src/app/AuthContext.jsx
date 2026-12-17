import { createContext, useContext, useEffect, useMemo, useState } from "react";
import http from "../api/http";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    http.get("/auth/me")
      .then(({ data }) => { if (active) setUser(data.data.user); })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status !== 401) {
          setError(requestError.response?.data?.error?.message || "Could not load your session.");
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    error,
    async login(credentials) {
      const { data } = await http.post("/auth/login", credentials);
      setUser(data.data.user);
      setError("");
      return data.data.user;
    },
    async register(values) {
      const { data } = await http.post("/auth/register", values);
      setUser(data.data.user);
      setError("");
      return data.data.user;
    },
    async logout() {
      await http.post("/auth/logout");
      setUser(null);
    },
  }), [user, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
