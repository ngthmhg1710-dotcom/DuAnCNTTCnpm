import { PrismaService } from '../prisma.service';

const LABEL: Record<string, string> = { STUDENT: 'Sinh viên', STAFF: 'Cán bộ', ADMIN: 'Admin' };
export const ROLE_LOCKED = 'Tạm khóa';
export const ROLE_LOCKED_MESSAGE = 'Vai trò của bạn đang bị tạm khóa. Vui lòng liên hệ quản trị viên.';

// Vai trò bị khóa ở trang Vai trò & Quyền thì mọi người thuộc vai trò đó không đăng nhập/dùng được hệ thống.
// Admin không bao giờ bị khóa theo vai trò, tránh khóa hết quản trị rồi không mở lại được.
export async function roleLocked(prisma: PrismaService, role: string) {
  if (role === 'ADMIN' || !LABEL[role]) return false;
  const def = await prisma.roleDef.findUnique({ where: { name: LABEL[role] }, select: { status: true } });
  return def?.status === ROLE_LOCKED;
}
