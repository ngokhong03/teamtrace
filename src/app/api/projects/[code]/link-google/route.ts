import { getStore } from "@/lib/store";
import { HttpError, authenticate, route } from "@/lib/http";
import { getAuthUser } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

/**
 * Liên kết phiên thành viên hiện tại (đang vào bằng PIN) với tài khoản Google đang đăng nhập
 * để đồng bộ dự án này lên mọi thiết bị.
 */
export const POST = route(async (req: Request, p: { code: string }) => {
  const { project, member } = await authenticate(req, p.code);
  const authUser = await getAuthUser(req);
  if (!authUser) {
    throw new HttpError(401, "Vui lòng đăng nhập tài khoản Google trước khi liên kết");
  }

  if (member.userId && member.userId !== authUser.id) {
    throw new HttpError(409, "Thành viên này đã được liên kết với một tài khoản Google khác.");
  }

  const store = getStore();
  const existingOwner = await store.findMemberByUserId(project.id, authUser.id);
  if (existingOwner && existingOwner.id !== member.id) {
    throw new HttpError(409, `Tài khoản Google này đã liên kết với ${existingOwner.name} (${existingOwner.studentId}) trong nhóm.`);
  }

  await store.updateMember(project.id, member.id, {
    userId: authUser.id,
    email: authUser.email,
    avatarUrl: authUser.avatarUrl,
  });

  return {
    ok: true,
    linkedGoogle: true,
    email: authUser.email,
    avatarUrl: authUser.avatarUrl || undefined,
  };
});
