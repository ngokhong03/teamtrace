import { getStore } from "@/lib/store";
import { HttpError, getProjectOr404, route } from "@/lib/http";
import { getAuthUser } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

/**
 * Kiểm tra xem tài khoản Google hiện tại đã tham gia dự án [code] chưa.
 * Nếu đã có -> trả về phiên thành viên ngay để vào nhóm 1 chạm không cần nhập PIN.
 */
export const POST = route(async (req: Request, p: { code: string }) => {
  const project = await getProjectOr404(p.code);
  const authUser = await getAuthUser(req);
  if (!authUser) {
    throw new HttpError(401, "Chưa đăng nhập tài khoản Google");
  }

  const store = getStore();
  const member = await store.findMemberByUserId(project.id, authUser.id);
  if (!member) {
    return { joined: false as const };
  }

  if ((authUser.avatarUrl && authUser.avatarUrl !== member.avatarUrl) || (authUser.email && authUser.email !== member.email)) {
    await store.updateMember(project.id, member.id, {
      email: authUser.email,
      avatarUrl: authUser.avatarUrl,
    });
  }

  return {
    joined: true as const,
    memberId: member.id,
    token: member.token,
    name: member.name,
    avatarUrl: authUser.avatarUrl || member.avatarUrl || undefined,
  };
});
