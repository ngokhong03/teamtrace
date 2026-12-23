"use client";

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export interface GoogleUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

let client: SupabaseClient | null = null;

export function isGoogleAuthEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Client Supabase phía trình duyệt chỉ dùng cho Supabase Auth (Google OAuth PKCE).
 * Dữ liệu nghiệp vụ vẫn đi qua Next.js API routes (service_role) để giữ chặt RLS.
 */
export function getSupabaseBrowser(): SupabaseClient | null {
  if (!isGoogleAuthEnabled()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        // Tự xử lý ?code= ở /auth/callback để tránh gọi exchangeCodeForSession 2 lần.
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

export function toGoogleUser(user: User | null | undefined): GoogleUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const email = user.email ?? "";
  const rawName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    (email ? email.split("@")[0] : "Thành viên");
  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
    (typeof meta.picture === "string" && meta.picture.trim()) ||
    "";
  return { id: user.id, email, name: rawName, avatarUrl };
}

export async function getGoogleAccessToken(): Promise<string | null> {
  const sb = getSupabaseBrowser();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}
