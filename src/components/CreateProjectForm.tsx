"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { GoogleButton, GoogleUserBanner } from "./GoogleAuthControls";
import { Alert, Button, Field, inputCls } from "./ui";
import { api, saveSession } from "@/lib/client";

export default function CreateProjectForm() {
  const router = useRouter();
  const { user, enabled, signInWithGoogle, signOutGoogle } = useAuth();
  const [f, setF] = useState({ name: "", course: "", deadline: "", leaderName: "", leaderStudentId: "", leaderPin: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (user?.name) {
      setF((prev) => (prev.leaderName ? prev : { ...prev, leaderName: user.name }));
    }
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = user
        ? {
            name: f.name,
            course: f.course,
            deadline: f.deadline,
            leaderName: f.leaderName,
            leaderStudentId: f.leaderStudentId,
          }
        : f;
      const r = await api<{ code: string; memberId: string; token: string; name: string; avatarUrl?: string }>(
        "/api/projects",
        { body: payload }
      );
      saveSession(r.code, {
        memberId: r.memberId,
        token: r.token,
        name: r.name,
        avatarUrl: r.avatarUrl,
        projectName: f.name.trim(),
        lastOpenedAt: Date.now(),
      });
      router.push(`/p/${r.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Có lỗi xảy ra");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {user ? (
        <GoogleUserBanner
          user={user}
          hint="Đã đăng nhập Google — không cần nhớ mã PIN, dự án sẽ đồng bộ trên mọi thiết bị."
          onSwitch={() => void signInWithGoogle("/?tab=create")}
          onSignOut={() => void signOutGoogle()}
        />
      ) : (
        enabled && (
          <div className="space-y-3">
            <GoogleButton label="Đăng nhập Google (không cần nhớ PIN)" nextPath="/?tab=create" />
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>hoặc tạo nhanh bằng mã PIN</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </div>
        )
      )}

      <Field label="Tên dự án" required>
        <input
          className={inputCls}
          name="projectName"
          value={f.name}
          onChange={set("name")}
          placeholder="VD: Kế hoạch marketing cho thương hiệu X"
          required
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Môn học / Bộ phận">
          <input
            className={inputCls}
            name="course"
            value={f.course}
            onChange={set("course")}
            placeholder="VD: Marketing căn bản – FTU"
          />
        </Field>
        <Field label="Deadline nộp bài">
          <input type="date" name="deadline" className={inputCls} value={f.deadline} onChange={set("deadline")} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ tên trưởng nhóm" required>
          <input
            className={inputCls}
            name="leaderName"
            value={f.leaderName}
            onChange={set("leaderName")}
            placeholder="Nguyễn Văn A"
            autoComplete="name"
            required
          />
        </Field>
        <Field label="Mã sinh viên / Mã nhân viên" required>
          <input
            className={inputCls}
            name="leaderStudentId"
            value={f.leaderStudentId}
            onChange={set("leaderStudentId")}
            placeholder="VD: 2311110001 / NV01"
            required
          />
        </Field>
      </div>
      {!user && (
        <Field label="Mã PIN của bạn (4–6 chữ số)" required hint="Dùng để vào lại dự án trên thiết bị khác. Hãy nhớ PIN này.">
          <input
            className={inputCls}
            name="leaderPin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            pattern="\d{4,6}"
            minLength={4}
            maxLength={6}
            value={f.leaderPin}
            onChange={(e) => setF({ ...f, leaderPin: e.target.value.replace(/\D/g, "") })}
            placeholder="••••"
            required
          />
        </Field>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" loading={busy} className="w-full" size="lg">
        <Rocket className="h-4 w-4" /> Tạo dự án & lấy mã nhóm
      </Button>
      <p className="text-center text-xs text-slate-500">Sau khi tạo, bạn nhận mã 6 số để gửi cho các thành viên.</p>
    </form>
  );
}
