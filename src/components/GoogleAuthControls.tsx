"use client";

import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { Alert, Avatar } from "./ui";
import { cn } from "@/lib/utils";
import type { GoogleUser } from "@/lib/supabaseBrowser";

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg className={cn("h-4 w-4 shrink-0", className)} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GoogleButton({
  label = "Tiếp tục với Google",
  nextPath,
  size = "md",
  className,
}: {
  label?: string;
  nextPath?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { enabled, signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!enabled) return null;

  async function onClick() {
    setBusy(true);
    setError("");
    const err = await signInWithGoogle(nextPath);
    if (err) {
      setError(err);
      setBusy(false);
    }
  }

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-5 py-3 text-sm",
  }[size];

  return (
    <div className={cn("space-y-2", className)}>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className={cn(
          "inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
          sizes
        )}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-indigo-600" /> : <GoogleLogo />}
        <span>{label}</span>
      </button>
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}

export function GoogleUserBanner({
  user,
  hint,
  onSwitch,
  onSignOut,
}: {
  user: GoogleUser;
  hint?: string;
  onSwitch: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
      <div className="flex items-center gap-3">
        <Avatar name={user.name} src={user.avatarUrl} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
          <p className="truncate text-xs text-slate-600">{user.email}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onSwitch}
            className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-white/80"
          >
            Đổi tài khoản
          </button>
          <button
            type="button"
            onClick={onSignOut}
            title="Đăng xuất Google"
            aria-label="Đăng xuất Google"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/80 hover:text-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {hint && <p className="mt-2 text-xs text-emerald-800">{hint}</p>}
    </div>
  );
}

export function HeaderAuthControl() {
  const { user, loading, enabled, signInWithGoogle, signOutGoogle } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!enabled) return null;
  if (loading) {
    return <span className="h-8 w-24 animate-pulse rounded-xl bg-slate-100" aria-hidden />;
  }

  if (user) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1.5 pr-2 shadow-sm">
        <Avatar name={user.name} src={user.avatarUrl} size={26} />
        <span className="hidden max-w-[130px] truncate text-xs font-semibold text-slate-800 sm:inline">{user.name}</span>
        <button
          type="button"
          onClick={() => signOutGoogle()}
          title={`Đăng xuất Google (${user.email})`}
          aria-label="Đăng xuất Google"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const err = await signInWithGoogle();
        if (err) setBusy(false);
      }}
      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" /> : <GoogleLogo className="h-3.5 w-3.5" />}
      <span>Đăng nhập Google</span>
    </button>
  );
}
