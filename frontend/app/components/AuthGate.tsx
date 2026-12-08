import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { getCurrentUser, getToken, login, saveToken, type AuthUser } from "../lib/auth";

const demoAccounts = [
  ["Patient", "patient@careloop.test"],
  ["Doctor", "doctor@careloop.test"],
  ["Pharmacy", "pharmacy@careloop.test"],
  ["Admin", "admin@careloop.test"],
] as const;

export default function AuthGate({ children }: { children: (user: AuthUser, token: string, logout: () => void) => ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string>(demoAccounts[0][1]);
  const [password, setPassword] = useState("CareLoop123!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const existing = getToken();
    if (!existing) { setLoading(false); return; }
    getCurrentUser(existing).then(current => {
      if (!active) return;
      if (current) { setUser(current); setToken(existing); }
      else saveToken(null);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setSubmitting(true);
    try {
      const session = await login(email, password);
      saveToken(session.token); setToken(session.token); setUser(session.user);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to sign in"); }
    finally { setSubmitting(false); }
  }
  function logout() { saveToken(null); setToken(null); setUser(null); }

  if (loading) return <div className="auth-loading">Opening your CareLoop workspace…</div>;
  if (user && token) return <>{children(user, token, logout)}</>;

  return <main className="auth-screen"><section className="auth-card card">
    <div className="brand auth-brand"><div className="brand-mark">♡</div><div><strong>CareLoop</strong><span>Greenfield Health Centre</span></div></div>
    <div className="eyebrow">CONNECTED CARE</div><h1>Sign in to your workspace</h1><p className="muted">Continue with your patient, clinician, pharmacy or clinic administrator account.</p>
    <form onSubmit={submit} className="auth-form">
      <label className="field"><span>Email</span><input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required /></label>
      <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="button primary auth-submit" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in →"}</button>
    </form>
    <div className="demo-access"><b>Demo accounts</b><span>Use password <code>CareLoop123!</code></span><div>{demoAccounts.map(([label, account]) => <button type="button" key={account} onClick={() => { setEmail(account); setPassword("CareLoop123!"); setError(""); }}>{label}</button>)}</div></div>
  </section></main>;
}
