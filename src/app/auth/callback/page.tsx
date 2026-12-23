"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { consumeStoredNextPath, sanitizeNextPath } from "@/components/AuthProvider";
import { Alert, Card, Spinner } from "@/components/ui";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const handledRef = useRef(false);
  const [error, setError] = useState("");
  const [nextUrl, setNextUrl] = useState("/");

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const queryNext = params.get("next");
    const target = queryNext ? sanitizeNextPath(queryNext) : consumeStoredNextPath();
    setNextUrl(target);

    const oauthError = params.get("error");
    const oauthDesc = params.get("error_description");
    if (oauthError) {
      setError(oauthDesc || "Đăng nhập Google đã bị huỷ hoặc xảy ra lỗi.");
      return;
    }

    const sb = getSupabaseBrowser();
    if (!sb) {
      setError("Đăng nhập Google chưa được cấu hình trên máy chủ.");
      return;
    }

    const code = params.get("code");
    if (code) {
      sb.auth
        .exchangeCodeForSession(code)
        .then(({ error: exErr }) => {
          if (exErr) {
            setError(exErr.message || "Không hoàn tất được phiên đăng nhập Google.");
            return;
          }
          router.replace(target);
        })
        .catch(() => setError("Không kết nối được tới máy chủ xác thực."));
      return;
    }

    // Trường hợp đã có session sẵn hoặc hash redirect
    sb.auth
      .getSession()
      .then(({ data }) => {
        if (data.session) router.replace(target);
        else setError("Thiếu mã xác thực từ Google. Vui lòng thử đăng nhập lại.");
      })
      .catch(() => setError("Không kiểm tra được phiên đăng nhập."));
  }, [params, router]);

  if (!error) {
    return <Spinner label="Đang hoàn tất đăng nhập Google…" />;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-xl font-extrabold text-slate-900">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <BarChart3 className="h-5 w-5" />
        </span>
        TeamTrace
      </Link>
      <Card className="space-y-4 p-5 sm:p-6">
        <Alert tone="error">{error}</Alert>
        <div className="flex items-center justify-between text-sm">
          <Link href={nextUrl} className="font-semibold text-indigo-600 hover:underline">
            ← Quay lại trang trước
          </Link>
          <Link href="/" className="text-slate-500 hover:underline">
            Về trang chủ
          </Link>
        </div>
      </Card>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<Spinner label="Đang hoàn tất đăng nhập Google…" />}>
      <CallbackInner />
    </Suspense>
  );
}
