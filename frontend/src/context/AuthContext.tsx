"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  date_joined?: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  mode: "backend" | "preview";
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  authMode: "backend" | "preview" | null;
  isReady: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (payload: RegisterPayload) => Promise<AuthResult>;
  refreshAccessToken: () => Promise<string | null>;
  signOut: () => void;
}

const SESSION_KEY = "abir_auth_session_v1";
const PREVIEW_USERS_KEY = "abir_preview_users_v1";

interface PreviewAccount extends AuthUser {
  password: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractApiError(data: Record<string, unknown>, fallback: string): string {
  if (typeof data.detail === "string") return data.detail;
  const messages: string[] = [];
  for (const [field, val] of Object.entries(data)) {
    if (Array.isArray(val) && val.length > 0) {
      messages.push(`${field}: ${String(val[0])}`);
    } else if (typeof val === "string") {
      messages.push(`${field}: ${val}`);
    }
  }
  return messages.length > 0 ? messages.join(" · ") : fallback;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isReady, setIsReady] = useState(false);

  const persistSession = useCallback((next: AuthSession) => {
    setSession(next);
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  }, []);

  useEffect(() => {
    let active = true;
    const loadSession = async () => {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) {
          if (active) setIsReady(true);
          return;
        }
        const parsed = JSON.parse(raw) as AuthSession;
        if (parsed.mode === "backend" && parsed.accessToken) {
          let access = parsed.accessToken;
          let res = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${access}` },
          });

          // Automatically refresh expired access token using refresh token
          if (res.status === 401 && parsed.refreshToken) {
            const refreshRes = await fetch("/api/auth/refresh", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ refresh: parsed.refreshToken }),
            });
            if (refreshRes.ok) {
              const refreshData = (await refreshRes.json().catch(() => ({}))) as {
                access?: string;
                refresh?: string;
              };
              if (refreshData.access) {
                access = refreshData.access;
                res = await fetch("/api/auth/me", {
                  headers: { Authorization: `Bearer ${access}` },
                });
                parsed.accessToken = access;
                if (refreshData.refresh) parsed.refreshToken = refreshData.refresh;
              }
            }
          }

          if (res.ok) {
            const me = (await res.json()) as AuthUser;
            const updated: AuthSession = { ...parsed, accessToken: access, user: me };
            localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
            if (active) setSession(updated);
          } else if (res.status === 401) {
            localStorage.removeItem(SESSION_KEY);
          } else if (active) {
            setSession(parsed);
          }
        } else if (active) {
          setSession(parsed);
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      } finally {
        if (active) setIsReady(true);
      }
    };
    loadSession();
    return () => {
      active = false;
    };
  }, []);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    if (!session || session.mode !== "backend" || !session.refreshToken) {
      return null;
    }
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: session.refreshToken }),
      });
      if (!res.ok) return null;
      const data = (await res.json().catch(() => ({}))) as {
        access?: string;
        refresh?: string;
      };
      if (!data.access) return null;
      persistSession({
        ...session,
        accessToken: data.access,
        refreshToken: data.refresh ?? session.refreshToken,
      });
      return data.access;
    } catch {
      return null;
    }
  }, [persistSession, session]);

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: "Please enter both email and password." };
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

      if (res.ok && typeof data.access === "string" && data.user) {
        persistSession({
          user: data.user as AuthUser,
          accessToken: data.access,
          refreshToken: String(data.refresh ?? ""),
          mode: "backend",
        });
        return { ok: true };
      }

      if (res.status !== 503 && res.status !== 404) {
        return {
          ok: false,
          error: extractApiError(data, "Invalid email or password."),
        };
      }
    } catch {
      // Fall through to local preview auth if backend is offline
    }

    // Preview fallback when Django API is offline
    const storedRaw = localStorage.getItem(PREVIEW_USERS_KEY);
    const previewUsers: PreviewAccount[] = storedRaw ? JSON.parse(storedRaw) : [];
    const match = previewUsers.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password === password
    );

    if (!match) {
      return { ok: false, error: "Invalid email or password." };
    }

    persistSession({
      user: {
        id: match.id,
        username: match.username,
        email: match.email,
        first_name: match.first_name,
        last_name: match.last_name,
        role: match.role ?? "CUSTOMER",
        date_joined: match.date_joined,
      },
      accessToken: "preview-token",
      refreshToken: "preview-refresh",
      mode: "preview",
    });
    return { ok: true };
  };

  const signUp = async (payload: RegisterPayload): Promise<AuthResult> => {
    const cleanEmail = payload.email.trim().toLowerCase();
    const requestBody: Record<string, string> = {
      email: cleanEmail,
      password: payload.password,
    };
    if (payload.username?.trim()) requestBody.username = payload.username.trim();
    if (payload.first_name?.trim()) requestBody.first_name = payload.first_name.trim();
    if (payload.last_name?.trim()) requestBody.last_name = payload.last_name.trim();

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

      if (res.ok && typeof data.access === "string" && data.user) {
        persistSession({
          user: data.user as AuthUser,
          accessToken: data.access,
          refreshToken: String(data.refresh ?? ""),
          mode: "backend",
        });
        return { ok: true };
      }

      if (res.status !== 503 && res.status !== 404) {
        return {
          ok: false,
          error: extractApiError(data, "Unable to create account. Check your details."),
        };
      }
    } catch {
      // Fall through to local preview auth if backend is offline
    }

    // Preview fallback matching backend auto-username behavior when Django is offline
    const storedRaw = localStorage.getItem(PREVIEW_USERS_KEY);
    const previewUsers: PreviewAccount[] = storedRaw ? JSON.parse(storedRaw) : [];
    const generatedUsername =
      requestBody.username || cleanEmail.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "");

    if (
      previewUsers.some(
        (u) =>
          u.email.toLowerCase() === cleanEmail ||
          u.username.toLowerCase() === generatedUsername.toLowerCase()
      )
    ) {
      return { ok: false, error: "email: A user with that email or username already exists." };
    }

    const created: PreviewAccount = {
      id: Date.now(),
      username: generatedUsername,
      email: cleanEmail,
      first_name: requestBody.first_name ?? "",
      last_name: requestBody.last_name ?? "",
      role: "CUSTOMER",
      date_joined: new Date().toISOString(),
      password: payload.password,
    };
    localStorage.setItem(PREVIEW_USERS_KEY, JSON.stringify([...previewUsers, created]));

    persistSession({
      user: {
        id: created.id,
        username: created.username,
        email: created.email,
        first_name: created.first_name,
        last_name: created.last_name,
        role: created.role,
        date_joined: created.date_joined,
      },
      accessToken: "preview-token",
      refreshToken: "preview-refresh",
      mode: "preview",
    });
    return { ok: true };
  };

  const signOut = () => {
    setSession(null);
    localStorage.removeItem(SESSION_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        accessToken: session?.accessToken ?? null,
        authMode: session?.mode ?? null,
        isReady,
        signIn,
        signUp,
        refreshAccessToken,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
