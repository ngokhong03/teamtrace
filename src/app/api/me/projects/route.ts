import { getStore } from "@/lib/store";
import { HttpError, route } from "@/lib/http";
import { getAuthUser } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

/** Danh sách toàn bộ dự án đã liên kết với tài khoản Google đang đăng nhập (đồng bộ xuyên thiết bị). */
export const GET = route(async (req: Request) => {
  const authUser = await getAuthUser(req);
  if (!authUser) {
    throw new HttpError(401, "Chưa đăng nhập tài khoản Google");
  }
  const projects = await getStore().listUserProjects(authUser.id);
  return { user: authUser, projects };
});
