"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BarChart3, Cloud, EyeOff, Sparkles, Users, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import CreateProjectForm from "@/components/CreateProjectForm";
import { GoogleButton, HeaderAuthControl } from "@/components/GoogleAuthControls";
import LandingSections from "@/components/Landing";
import { Alert, Avatar, Badge, Button, Card, inputCls } from "@/components/ui";
import { api, clearSession, listSessions, saveSession, type SavedProject } from "@/lib/client";
import type { UserProjectSummary } from "@/lib/types";

interface DisplayProject {
  code: string;
  projectName: string;
  name: string;
  avatarUrl?: string;
  synced: boolean;
  memberId: string;
  token: string;
}

export default function Home() {
  const router = useRouter();
  const { user, enabled } = useAuth();
  const [tab, setTab] = useState<"join" | "create">("join");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<SavedProject[]>([]);
  const [syncedProjects, setSyncedProjects] = useState<UserProjectSummary[]>([]);

  // Đọc localStorage & query ?tab=create sau khi mount (tránh lệch giữa server và client)
  useEffect(() => {
    setSaved(listSessions());
    const qTab = new URLSearchParams(window.location.search).get("tab");
    if (qTab === "create") setTab("create");
  }, []);

  // Đồng bộ danh sách dự án từ tài khoản Google (nếu đã đăng nhập)
  useEffect(() => {
    if (!user) {
      setSyncedProjects([]);
      return;
    }
    let active = true;
    api<{ projects: UserProjectSummary[] }>("/api/me/projects")
      .then((res) => {
        if (active) setSyncedProjects(res.projects ?? []);
      })
      .catch(() => {
        if (active) setSyncedProjects([]);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const allProjects = useMemo<DisplayProject[]>(() => {
    const map = new Map<string, DisplayProject>();
    for (const p of syncedProjects) {
      map.set(p.code, {
        code: p.code,
        projectName: p.projectName,
        name: p.name,
        avatarUrl: p.avatarUrl || undefined,
        synced: true,
        memberId: p.memberId,
        token: p.token,
      });
    }
    for (const s of saved) {
      if (!map.has(s.code)) {
        map.set(s.code, {
          code: s.code,
          projectName: s.projectName ?? `Nhóm ${s.code}`,
          name: s.name,
          avatarUrl: s.avatarUrl,
          synced: false,
          memberId: s.memberId,
          token: s.token,
        });
      }
    }
    return Array.from(map.values());
  }, [syncedProjects, saved]);

  function join(e: React.FormEvent) {
    e.preventDefault();
    const c = code.replace(/\D/g, "");
    if (c.length !== 6) return setError("Mã nhóm gồm 6 chữ số");
    router.push(`/p/${c}`);
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:pt-14">
      <header className="mb-8 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <BarChart3 className="h-5 w-5" />
        </span>
        <span className="text-xl font-extrabold tracking-tight text-slate-900">TeamTrace</span>
        <nav className="ml-auto hidden gap-5 text-sm font-medium text-slate-600 md:flex">
          <a href="#danh-cho-ai" className="hover:text-indigo-600">Dành cho ai</a>
          <a href="#cach-hoat-dong" className="hover:text-indigo-600">Cách hoạt động</a>
          <a href="#cac-goi" className="hover:text-indigo-600">Các gói</a>
        </nav>
        <div className="ml-auto md:ml-4">
          <HeaderAuthControl />
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <section>
          <p className="mb-3 inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Track – Evaluate – Grow
          </p>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl">
            Làm việc nhóm minh bạch.
            <br />
            <span className="text-indigo-600">Đánh giá công bằng.</span>
          </h1>
          <p className="mt-4 max-w-lg text-slate-600">
            Nền tảng ghi nhận và đánh giá đóng góp thực tế của từng người trong nhóm – cho nhóm sinh viên, đội dự án và
            doanh nghiệp. Mỗi thành viên ghi lại công việc kèm minh chứng, đánh giá chéo ẩn danh và nhận báo cáo đóng góp có
            dữ liệu – không còn cảnh người làm nhiều, người làm ít mà kết quả như nhau.
          </p>
          <ul className="mt-6 space-y-3">
            {[
              [
                Users,
                "Vào nhóm trong 10 giây",
                "Chỉ cần mã phòng 6 số + mã SV/NV (hoặc đăng nhập Google để đồng bộ mọi thiết bị và vào 1 chạm không cần nhớ PIN).",
              ],
              [EyeOff, "Đánh giá chéo ẩn danh thật sự", "Hệ thống không lưu ai chấm ai, nên ai cũng dám nói thật."],
              [Sparkles, "Báo cáo đóng góp có AI", "Điểm 0–100, biểu đồ 5 trục và gợi ý cải thiện cho từng người."],
            ].map(([Icon, title, desc]) => {
              const I = Icon as typeof Users;
              return (
                <li key={title as string} className="flex gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
                    <I className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">{title as string}</span>
                    <span className="block text-sm text-slate-500">{desc as string}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-4">
        {allProjects.length > 0 && (
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {user ? "Dự án của bạn" : "Dự án của bạn trên thiết bị này"}
              </h2>
              {user && (
                <Badge tone="emerald">
                  <Cloud className="h-3 w-3" /> Đồng bộ Google
                </Badge>
              )}
            </div>
            <ul className="space-y-2">
              {allProjects.map((s) => (
                <li key={s.code} className="flex items-center gap-2">
                  <Link
                    href={`/p/${s.code}`}
                    onClick={() => {
                      if (s.synced) {
                        saveSession(s.code, {
                          memberId: s.memberId,
                          token: s.token,
                          name: s.name,
                          avatarUrl: s.avatarUrl,
                          projectName: s.projectName,
                          lastOpenedAt: Date.now(),
                        });
                      }
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 transition hover:border-indigo-300 hover:bg-indigo-50/50"
                  >
                    <Avatar name={s.name} src={s.avatarUrl} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">{s.projectName}</span>
                      <span className="block truncate text-xs text-slate-500">
                        Mã <span className="font-mono">{s.code}</span> · {s.name}
                        {s.synced ? " · Google" : ""}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-indigo-500" />
                  </Link>
                  {!s.synced && (
                    <button
                      aria-label="Xoá nhóm khỏi thiết bị này"
                      title="Xoá khỏi thiết bị này (cần nhập lại mã và PIN khi vào lại)"
                      onClick={() => {
                        clearSession(s.code);
                        setSaved(listSessions());
                      }}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card className="p-5 sm:p-6">
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            {(
              [
                ["join", "Tham gia nhóm"],
                ["create", "Tạo nhóm mới"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`rounded-lg py-2 transition ${tab === k ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "join" ? (
            <div className="space-y-4">
              <form onSubmit={join} className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">Mã phòng / Mã nhóm (6 chữ số)</span>
                  <input
                    name="code"
                    className={`${inputCls} text-center text-2xl font-bold tracking-[0.4em]`}
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.replace(/\D/g, ""));
                      setError("");
                    }}
                    placeholder="000000"
                    autoFocus
                  />
                </label>
                {error && <Alert tone="error">{error}</Alert>}
                <Button type="submit" className="w-full" size="lg">
                  Tiếp tục <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
              {user ? (
                <p className="text-center text-xs text-emerald-700">
                  Đang đăng nhập Google ({user.email}) — vào nhóm 1 chạm không cần nhớ PIN.
                </p>
              ) : (
                <>
                  {enabled && (
                    <>
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span className="h-px flex-1 bg-slate-200" />
                        <span>hoặc</span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>
                      <GoogleButton label="Đăng nhập Google để đồng bộ nhóm" />
                    </>
                  )}
                  <p className="text-center text-xs text-slate-500">
                    Không cần đăng nhập vẫn vào được bằng mã phòng + mã SV/NV + mã PIN.
                  </p>
                </>
              )}
            </div>
          ) : (
            <CreateProjectForm />
          )}
        </Card>
        </div>
      </div>

      <LandingSections />
    </main>
  );
}
