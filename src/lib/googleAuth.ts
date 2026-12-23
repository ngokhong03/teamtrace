import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
}

let adminAuthClient: SupabaseClient | null = null;

function getAdminAuthClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!adminAuthClient) {
    adminAuthClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
  }
  return adminAuthClient;
}

/**
 * Xác thực JWT Supabase Auth từ header `Authorization: Bearer <token>`.
 * Trả về null nếu không có token, token hết hạn/không hợp lệ, hoặc chưa cấu hình Supabase.
 */
export async function getAuthUser(req: Request): Promise<AuthUser | null> {
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  if (!token) return null;

  const sb = getAdminAuthClient();
  if (!sb) return null;

  try {
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user) return null;
    const u = data.user;
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const email = u.email ?? "";
    const name =
      (typeof meta.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta.name === "string" && meta.name.trim()) ||
      (email ? email.split("@")[0] : "Thành viên");
    const avatarUrl =
      (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
      (typeof meta.picture === "string" && meta.picture.trim()) ||
      "";
    return { id: u.id, email, name, avatarUrl };
  } catch {
    return null;
  }
}
