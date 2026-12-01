import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { ACCESS, readToken } from './tokens';
import { ROLE_LOCKED_MESSAGE, roleLocked } from '../common/role-lock';

// Nhớ kết quả kiểm tra tài khoản/vai trò trong vài giây để mỗi yêu cầu không phải truy vấn DB lại (mỗi truy vấn tới DB từ xa mất ~0,5 giây).
// Khóa/xóa/đăng xuất/đổi vai trò gọi clearAuthCache() nên có hiệu lực ngay trên cùng máy chủ.
// ponytail: cache nằm trong bộ nhớ từng tiến trình; nếu chạy nhiều bản server thì hiệu lực chậm tối đa AUTH_TTL giây.
const AUTH_TTL = 10_000;
const authCache = new Map<number, { at: number; found: boolean; status?: string; tv?: number; locked: boolean }>();
export const clearAuthCache = () => authCache.clear();

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  // Đọc JWT access token (cookie HttpOnly hoặc header Bearer).
  // ponytail: 1 query/request để khóa/xóa tài khoản và đăng xuất có hiệu lực ngay; cache ngắn hạn nếu tải lớn.
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const bearer = request.headers.authorization?.replace(/^Bearer /, '');
    const payload = readToken(request.cookies?.[ACCESS] || bearer, 'access');
    if (!payload) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn.');
    const user = payload.user;
    let c = authCache.get(user.id);
    if (!c || Date.now() - c.at > AUTH_TTL) {
      const row = await this.prisma.user.findUnique({ where: { id: user.id }, select: { status: true, tokenVersion: true } });
      c = { at: Date.now(), found: !!row, status: row?.status, tv: row?.tokenVersion, locked: row ? await roleLocked(this.prisma, user.role) : false };
      authCache.set(user.id, c);
    }
    if (!c.found || c.status !== 'ACTIVE') throw new UnauthorizedException('Tài khoản đã bị khóa hoặc không còn tồn tại.');
    if (c.tv !== payload.tv) throw new UnauthorizedException('Phiên đăng nhập đã bị hủy.');
    if (c.locked) throw new UnauthorizedException(ROLE_LOCKED_MESSAGE);
    request.user = user;
    return true;
  }
}
