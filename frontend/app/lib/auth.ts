import type { Role } from "./workspace";

export type AuthUser = { id: string; email: string; name: string; role: Role };
export type AuthSession = { token: string; user: AuthUser };
const TOKEN_KEY = "careloop-access-token";
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export function getToken() { return typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY); }
export function saveToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}
export async function login(email: string, password: string): Promise<AuthSession> {
  const response = await fetch(`${API_BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Unable to sign in");
  return body as AuthSession;
}
export async function getCurrentUser(token: string): Promise<AuthUser | null> {
  try {
    const response = await fetch(`${API_BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    return response.ok ? await response.json() as AuthUser : null;
  } catch { return null; }
}
