"use client";

import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { GoogleButton, GoogleUserBanner } from "./GoogleAuthControls";
import { Alert, Button, Field, inputCls } from "./ui";
import { ApiError, api, saveSession, type Session } from "@/lib/client";

export default function JoinForm({
  code,
  projectName,
  course,
  onJoined,
  onGoogleReenter,
}: {
  code: string;
  projectName: string;
  course?: string;
  onJoined: (s: Session) => void;
  onGoogleReenter?: () => Promise<boolean>;
}) {
  const { user, enabled, signInWithGoogle, signOutGoogle } = useAuth();
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [pin, setPin] = useState("");
  const [needPinToLink, setNeedPinToLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reenterBusy, setReenterBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.name) {
      setName((prev) => prev || user.name);
    }
    if (!user) {
      setNeedPinToLink(false);
    }
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body: Record<string, string> = { name, studentId };
      if (!user || needPinToLink) {
        body.pin = pin;
      }
      const r = await api<{ memberId: string; token: string; name: string; avatarUrl?: string }>(
        `/api/projects/${code}/join`,
        { body }
      );
      const s: Session = {
        memberId: r.memberId,
        token: r.token,
        name: r.name,
        avatarUrl: r.avatarUrl,
        projectName,
        lastOpenedAt: Date.now(),
      };
      saveSession(code, s);
      onJoined(s);
    } catch (err) {
      if (err instanceof ApiError && err.data?.requirePinToLink) {
        setNeedPinToLink(true);
      }
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
    } finally {
      setBusy(false);
    }
  }

  async function quickReenter() {
    if (!onGoogleReenter) return;
    setReenterBusy(true);
    setError("");
    const ok = await onGoogleReenter();
    if (!ok) {
      setError("Tài khoản Google này chưa tham gia dự án. Hãy nhập Mã SV/NV bên dưới để tham gia.");
      setReenterBusy(false);
    }
  }

  const showPinField = !user || needPinToLink;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl bg-indigo-50 p-3.5">
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">Bạn được mời vào dự án</p>
        <p className="mt-0.5 text-lg font-bold text-slate-900">{projectName}</p>
        {course && <p className="text-sm text-slate-600">{course}</p>}
      </div>

      {user ? (
        <div className="space-y-2.5">
          <GoogleUserBanner
            user={user}
            hint="Đã đăng nhập Google — bỏ qua mã PIN, dự án tự đồng bộ trên mọi thiết bị."
            onSwitch={() => void signInWithGoogle(`/p/${code}`)}
            onSignOut={() => void signOutGoogle()}
          />
          {onGoogleReenter && (
            <Button type="button" variant="secondary" loading={reenterBusy} onClick={quickReenter} className="w-full">
              Vào lại ngay bằng Google ({user.email})
            </Button>
          )}
        </div>
      ) : (
        enabled && (
          <div className="space-y-3">
            <GoogleButton label="Tiếp tục với Google (vào 1 chạm)" nextPath={`/p/${code}`} />
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>hoặc vào nhanh bằng mã PIN</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </div>
        )
      )}

      <Field label="Họ và tên" required>
        <input
          className={inputCls}
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nguyễn Văn A"
          autoComplete="name"
          required
        />
      </Field>
      <Field label="Mã sinh viên / Mã nhân viên" required>
        <input
          className={inputCls}
          name="studentId"
          value={studentId}
          onChange={(e) => {
            setStudentId(e.target.value);
            if (needPinToLink) {
              setNeedPinToLink(false);
              setPin("");
            }
          }}
          placeholder="VD: 2311110001 / NV01"
          required
        />
      </Field>
      {showPinField && (
        <Field
          label={needPinToLink ? "Mã PIN cũ (nhập 1 lần để liên kết Google)" : "Mã PIN (4–6 chữ số)"}
          required
          hint={
            needPinToLink
              ? "Xác nhận mã PIN bạn đã đặt trước đây. Sau khi liên kết, các lần sau bạn vào thẳng bằng Google không cần PIN."
              : "Lần đầu: tự đặt PIN và nhớ nó. Vào lại trên thiết bị khác: nhập đúng PIN đã đặt. Sai 5 lần sẽ bị khoá 10 phút."
          }
        >
          <input
            className={inputCls}
            name="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            pattern="\d{4,6}"
            minLength={4}
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            placeholder="••••"
            required
          />
        </Field>
      )}
      {error && <Alert tone={needPinToLink ? "warn" : "error"}>{error}</Alert>}
      <Button type="submit" loading={busy} className="w-full" size="lg">
        <LogIn className="h-4 w-4" /> {needPinToLink ? "Liên kết Google & vào dự án" : "Vào dự án"}
      </Button>
    </form>
  );
}
