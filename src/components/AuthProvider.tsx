"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabaseBrowser, isGoogleAuthEnabled, toGoogleUser, type GoogleUser } from "@/lib/supabaseBrowser";

const NEXT_KEY = "teamtrace.auth.next";

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export function consumeStoredNextPath(): string {
  try {
    const val = sessionStorage.getItem(NEXT_KEY);
    if (val) sessionStorage.removeItem(NEXT_KEY);
    return sanitizeNextPath(val);
  } catch {
    return "/";
  }
}

interface AuthCtxValue {
  user: GoogleUser | null;
  loading: boolean;
  enabled: boolean;
  signInWithGoogle: (nextPath?: string) => Promise<string | null>;
  signOutGoogle: () => Promise<void>;
}

const AuthCtx = createContext<AuthCtxValue>({
  user: null,
  loading: false,
  enabled: false,
  signInWithGoogle: async () => "Chưa cấu hình đăng nhập Google",
  signOutGoogle: async () => {},
});

export function useAuth() {
  return useContext(AuthCtx);
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const enabled = isGoogleAuthEnabled();
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) {
      setLoading(false);
      return;
    }

    let active = true;
    sb.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(toGoogleUser(data.session?.user));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(toGoogleUser(session?.user));
      setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async (nextPath?: string): Promise<string | null> => {
    const sb = getSupabaseBrowser();
    if (!sb) return "Đăng nhập Google chưa được cấu hình trên máy chủ.";
    const fallback = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
    const safeNext = sanitizeNextPath(nextPath ?? fallback);
    try {
      sessionStorage.setItem(NEXT_KEY, safeNext);
    } catch {
      /* ignore */
    }
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: { prompt: "select_account" },
      },
    });
    return error ? error.message : null;
  }, []);

  const signOutGoogle = useCallback(async () => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    await sb.auth.signOut();
    setUser(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, enabled, signInWithGoogle, signOutGoogle }}>
      {children}
    </AuthCtx.Provider>
  );
}
