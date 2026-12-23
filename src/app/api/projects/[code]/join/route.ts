import { getStore } from "@/lib/store";
import { HttpError, getProjectOr404, readJson, route, str } from "@/lib/http";
import { LOCK_MINUTES, MAX_ATTEMPTS, hashPin, parsePin, verifyPin } from "@/lib/pin";
import { record } from "@/lib/activity";
import { getAuthUser } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

const MAX_MEMBERS = 12;

/**
 * Tham gia nhóm (hỗ trợ song song Google Auth và Mã SV/NV + PIN):
 * - Đã đăng nhập Google:
 *   + Đã có trong nhóm (theo user_id) -> vào thẳng 1 chạm.
 *   + Chưa có MSSV -> tạo mới không cần PIN.
 *   + Trùng MSSV tài khoản PIN cũ -> yêu cầu nhập PIN cũ 1 lần để liên kết an toàn.
 * - Chưa đăng nhập Google:
 *   + Giữ nguyên luồng Tên + Mã SV/NV + PIN (sai 5 lần -> khoá 10 phút).
 */
export const POST = route(async (req: Request, p: { code: string }) => {
  const project = await getProjectOr404(p.code);
  const body = await readJson(req);
  const authUser = await getAuthUser(req);

  const rawName = typeof body.name === "string" && body.name.trim() ? body.name : authUser?.name ?? "";
  const name = str(rawName, "Họ tên", { min: 2, max: 60 });
  const studentId = str(body.studentId, "Mã sinh viên / Mã nhân viên", { min: 3, max: 30 });
  const pinInput = typeof body.pin === "string" ? body.pin.trim() : "";

  const store = getStore();
  const existing = await store.findMemberByStudentId(project.id, studentId);

  if (existing) {
    // 1. Thành viên đã liên kết tài khoản Google trước đó
    if (existing.userId) {
      if (authUser && authUser.id === existing.userId) {
        if ((authUser.avatarUrl && authUser.avatarUrl !== existing.avatarUrl) || (authUser.email && authUser.email !== existing.email)) {
          await store.updateMember(project.id, existing.id, {
            email: authUser.email,
            avatarUrl: authUser.avatarUrl,
          });
        }
        return {
          memberId: existing.id,
          token: existing.token,
          name: existing.name,
          avatarUrl: authUser.avatarUrl || existing.avatarUrl || undefined,
          rejoined: true,
        };
      }
      if (authUser && authUser.id !== existing.userId) {
        throw new HttpError(409, "Mã sinh viên / Mã nhân viên này đã được liên kết với một tài khoản Google khác.");
      }
      if (!existing.pinHash) {
        throw new HttpError(401, 'Tài khoản này đăng ký bằng Google. Vui lòng bấm "Tiếp tục với Google" để vào lại.');
      }
      // Có cả PIN dự phòng -> tiếp tục kiểm tra PIN bên dưới
    }

    // 2. Kiểm tra trạng thái khoá PIN
    if (existing.lockedUntil && Date.parse(existing.lockedUntil) > Date.now()) {
      const mins = Math.ceil((Date.parse(existing.lockedUntil) - Date.now()) / 60_000);
      throw new HttpError(429, `Nhập sai PIN quá nhiều lần. Vui lòng thử lại sau ${mins} phút.`);
    }

    // 3. Đang đăng nhập Google & trùng MSSV tài khoản cũ chưa liên kết Google -> xác minh PIN cũ 1 lần để liên kết
    if (authUser && !existing.userId) {
      const alreadyMine = await store.findMemberByUserId(project.id, authUser.id);
      if (alreadyMine && alreadyMine.id !== existing.id) {
        throw new HttpError(409, `Tài khoản Google của bạn đã tham gia nhóm này với mã ${alreadyMine.studentId}.`);
      }

      if (existing.pinHash) {
        if (!pinInput) {
          throw new HttpError(
            409,
            "Mã này đã tham gia nhóm bằng PIN trước đó. Nhập mã PIN cũ 1 lần để liên kết với tài khoản Google.",
            { requirePinToLink: true }
          );
        }
        const pin = parsePin(pinInput);
        if (!verifyPin(pin, existing.pinHash)) {
          const attempts = existing.failedAttempts + 1;
          if (attempts >= MAX_ATTEMPTS) {
            await store.updateMember(project.id, existing.id, {
              failedAttempts: 0,
              lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString(),
            });
            throw new HttpError(429, `Nhập sai PIN ${MAX_ATTEMPTS} lần. Tài khoản bị khoá ${LOCK_MINUTES} phút.`);
          }
          await store.updateMember(project.id, existing.id, { failedAttempts: attempts });
          throw new HttpError(401, `PIN không đúng (còn ${MAX_ATTEMPTS - attempts} lần thử).`, { requirePinToLink: true });
        }
      }

      await store.updateMember(project.id, existing.id, {
        userId: authUser.id,
        email: authUser.email,
        avatarUrl: authUser.avatarUrl,
        failedAttempts: 0,
        lockedUntil: null,
      });
      return {
        memberId: existing.id,
        token: existing.token,
        name: existing.name,
        avatarUrl: authUser.avatarUrl || undefined,
        rejoined: true,
        linkedGoogle: true,
      };
    }

    // 4. Luồng PIN truyền thống (không đăng nhập Google)
    const pin = parsePin(body.pin);

    // Tài khoản cũ tạo trước khi có PIN: nhận PIN đầu tiên làm PIN chính thức.
    if (!existing.pinHash) {
      await store.updateMember(project.id, existing.id, {
        pinHash: hashPin(pin),
        failedAttempts: 0,
        lockedUntil: null,
      });
      return {
        memberId: existing.id,
        token: existing.token,
        name: existing.name,
        avatarUrl: existing.avatarUrl || undefined,
        rejoined: true,
      };
    }

    if (!verifyPin(pin, existing.pinHash)) {
      const attempts = existing.failedAttempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        await store.updateMember(project.id, existing.id, {
          failedAttempts: 0,
          lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString(),
        });
        throw new HttpError(429, `Nhập sai PIN ${MAX_ATTEMPTS} lần. Tài khoản bị khoá ${LOCK_MINUTES} phút.`);
      }
      await store.updateMember(project.id, existing.id, { failedAttempts: attempts });
      throw new HttpError(401, `PIN không đúng (còn ${MAX_ATTEMPTS - attempts} lần thử).`);
    }

    if (existing.failedAttempts > 0 || existing.lockedUntil) {
      await store.updateMember(project.id, existing.id, { failedAttempts: 0, lockedUntil: null });
    }
    return {
      memberId: existing.id,
      token: existing.token,
      name: existing.name,
      avatarUrl: existing.avatarUrl || undefined,
      rejoined: true,
    };
  }

  // Thành viên mới hoàn toàn
  if (authUser) {
    // Nếu tài khoản Google này đã ở trong nhóm với mã khác -> cho vào luôn, tránh nhân đôi thành viên
    const byUser = await store.findMemberByUserId(project.id, authUser.id);
    if (byUser) {
      return {
        memberId: byUser.id,
        token: byUser.token,
        name: byUser.name,
        avatarUrl: byUser.avatarUrl || authUser.avatarUrl || undefined,
        rejoined: true,
      };
    }
  }

  const pinHash = authUser
    ? pinInput
      ? hashPin(parsePin(pinInput))
      : null
    : hashPin(parsePin(body.pin));

  const members = await store.listMembers(project.id);
  if (members.length >= MAX_MEMBERS) {
    throw new HttpError(400, `Nhóm đã đủ ${MAX_MEMBERS} thành viên`);
  }
  const m = await store.addMember(project.id, {
    name,
    studentId,
    isLeader: false,
    pinHash,
    userId: authUser?.id ?? null,
    email: authUser?.email ?? "",
    avatarUrl: authUser?.avatarUrl ?? "",
  });
  await record(store, {
    projectId: project.id,
    actorId: m.id,
    type: "member_joined",
    taskId: null,
    logId: null,
    summary: "tham gia nhóm",
    detail: {},
  });
  return {
    memberId: m.id,
    token: m.token,
    name: m.name,
    avatarUrl: m.avatarUrl || undefined,
    rejoined: false,
  };
});
