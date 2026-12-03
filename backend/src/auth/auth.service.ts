import { cohortFromMssv } from '../common/cohort';
import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

import { checkPw, hashPw } from './password';
import { ROLE_LOCKED_MESSAGE, roleLocked } from '../common/role-lock';
import { clearAuthCache } from './session-auth.guard';

@Injectable()
export class AuthService {
  studentInfo(userId: number) {
    return this.prisma.student.findUnique({ where: { userId }, select: { className: true, major: true, cohort: true } });
  }

  async getAllUsers() {
    const [users, last] = await Promise.all([
      this.prisma.user.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.auditLog.groupBy({ by: ['userId'], where: { action: 'LOGIN', status: 'SUCCESS', userId: { not: null } }, _max: { createdAt: true } }),
    ]);
    const lastLogin = new Map(last.map((l) => [l.userId, l._max.createdAt]));
    return users.map(({ passwordHash, tokenVersion, ...u }) => ({ ...u, lastLogin: lastLogin.get(u.id) ?? null }));
  }

  // STAFF may only manage STUDENT accounts; ADMIN manages all.
  private async editable(actor: any, id: number) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new BadRequestException('Không tìm thấy tài khoản');
    if (actor.role !== 'ADMIN' && target.role !== 'STUDENT') throw new ForbiddenException('Không đủ quyền');
    return target;
  }

  async createUser(actor: any, b: any) {
    const role = actor.role === 'ADMIN' && b.role ? b.role : 'STUDENT';
    const email = String(b.email || '').trim().toLowerCase();
    const username = String(b.username || '').trim() || (role === 'STUDENT' ? email.split('@')[0] : email); // email sinh viên TDTU có dạng MSSV@student.tdtu.edu.vn
    if (!username || !email) throw new BadRequestException('Thiếu email');
    try {
      const user = await this.prisma.user.create({ data: { username, email, name: b.name || email.split('@')[0], role, passwordHash: b.password ? hashPw(String(b.password)) : null } });
      await this.ensureStudent(user);
      const { passwordHash, ...safe } = user;
      return safe;
    } catch {
      throw new BadRequestException('Username hoặc email đã tồn tại');
    }
  }

  async updateUser(actor: any, id: number, b: any) {
    await this.editable(actor, id);
    if (actor.id === id && b.status === 'INACTIVE') throw new BadRequestException('Không thể tự khóa tài khoản của mình');
    const data: any = {};
    if (b.name !== undefined) data.name = b.name;
    if (b.email !== undefined) data.email = b.email.trim().toLowerCase();
    if (b.status !== undefined) data.status = b.status;
    if (actor.role === 'ADMIN' && b.role) data.role = b.role;
    if (b.password) data.passwordHash = hashPw(String(b.password));
    try {
      const { passwordHash, ...safe } = await this.prisma.user.update({ where: { id }, data });
      clearAuthCache();
      return safe;
    } catch {
      throw new BadRequestException('Email đã tồn tại');
    }
  }

  async deleteUser(actor: any, id: number) {
    if (actor.id === id) throw new BadRequestException('Không thể tự xóa tài khoản của mình');
    const target = await this.editable(actor, id);
    if (target.role === 'STUDENT') throw new BadRequestException('Tài khoản sinh viên chỉ được khóa, không xóa (để giữ lịch sử hoạt động).');
    try {
      await this.prisma.user.delete({ where: { id } });
      clearAuthCache();
    } catch {
      throw new BadRequestException('Tài khoản đã có dữ liệu liên quan, hãy khóa thay vì xóa');
    }
    return { success: true };
  }

  constructor(private readonly prisma: PrismaService) {}

  // Student accounts need a Student row, otherwise they never show up for staff
  // and cannot register for activities or submit declarations.
  private async ensureStudent(user: any) {
    if (!user || user.role !== 'STUDENT' || typeof user.id !== 'number') return;
    try {
      await this.prisma.student.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, mssv: String(user.username).toUpperCase(), cohort: cohortFromMssv(user.username) },
      });
    } catch (e) {
      // DB offline or mssv clash: ignore, login must still work
    }
  }

  async loginWithCredentials(username: string, password?: string) {
    const cleanUsername = username.trim().toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: { OR: [{ username: { equals: cleanUsername, mode: 'insensitive' } }, { email: cleanUsername }] },
    });

    // Mọi vai trò đều phải có mật khẩu; tài khoản chưa có mật khẩu chỉ vào được bằng Google OAuth.
    if (!user?.passwordHash || !password || !checkPw(password, user.passwordHash)) {
      throw new UnauthorizedException('Sai tài khoản hoặc mật khẩu.');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Tài khoản đang bị khóa hoặc không hoạt động.');
    }
    if (await roleLocked(this.prisma, user.role)) throw new UnauthorizedException(ROLE_LOCKED_MESSAGE);

    await this.ensureStudent(user);
    return { id: user.id, username: user.username, name: user.name, email: user.email, role: user.role };
  }

  // Tên tạm do hệ thống tự điền khi admin thêm tài khoản chỉ bằng email (rỗng, trùng username/email hoặc phần trước @).
  // Lần đăng nhập Google đầu tiên thì thay bằng tên thật trong hồ sơ Google; tên admin đã tự nhập thì giữ nguyên.
  private isPlaceholderName(u: { name?: string | null; username: string; email: string }) {
    const n = (u.name ?? '').trim().toLowerCase();
    return !n || n === u.username.toLowerCase() || n === u.email.toLowerCase() || n === u.email.split('@')[0].toLowerCase();
  }

  private async fillGoogleName(user: any, googleName?: string | null) {
    const real = (googleName ?? '').trim();
    if (!real || real.toLowerCase() === user.email.toLowerCase() || !this.isPlaceholderName(user)) return user;
    try {
      return await this.prisma.user.update({ where: { id: user.id }, data: { name: real } });
    } catch {
      return user;
    }
  }

  // Chỉ gọi với email đã được Google xác thực (ID token hoặc OAuth callback).
  async loginWithGoogle(email: string, googleName?: string | null) {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail.endsWith('@tdtu.edu.vn') && !cleanEmail.endsWith('@student.tdtu.edu.vn')) {
      throw new UnauthorizedException('Hệ thống chỉ cho phép đăng nhập bằng email trường TDTU (@tdtu.edu.vn hoặc @student.tdtu.edu.vn).');
    }

    // Chỉ cho vào tài khoản đã có trong DB (import hoặc admin tạo), không tự tạo tài khoản mới.
    const found = await this.prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!found) throw new UnauthorizedException('Email chưa có trong hệ thống. Vui lòng liên hệ quản trị viên.');

    if (found.status !== 'ACTIVE') {
      throw new UnauthorizedException('Tài khoản đang bị khóa hoặc không hoạt động.');
    }
    if (await roleLocked(this.prisma, found.role)) throw new UnauthorizedException(ROLE_LOCKED_MESSAGE);

    const user = await this.fillGoogleName(found, googleName);
    await this.ensureStudent(user);
    return { id: user.id, username: user.username, name: user.name, email: user.email, role: user.role };
  }

  async verifyGoogleIdToken(idToken: string) {
    try {
      const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
      if (!res.ok) {
        throw new UnauthorizedException('Google ID Token không hợp lệ hoặc đã hết hạn.');
      }
      const payload = await res.json();
      if (payload.aud !== process.env.OAUTH_GOOGLE_CLIENT_ID) {
        throw new UnauthorizedException('Google ID Token không dành cho ứng dụng này.');
      }
      if (!payload.email || (payload.email_verified !== 'true' && payload.email_verified !== true)) {
        throw new UnauthorizedException('Email Google chưa được xác thực.');
      }

      return this.loginWithGoogle(payload.email, payload.name);
    } catch (error: any) {
      throw new UnauthorizedException(error.message || 'Xác thực Google OAuth 2.0 thất bại.');
    }
  }

  async findOrLinkOAuthUser(input: { provider: string; subject: string; email: string; name: string }) {
    let user: any = null;
    try {
      user = await this.prisma.user.findUnique({ where: { email: input.email } });
    } catch (e) {
      // Database connection offline
    }

    if (!user) {
      return this.loginWithGoogle(input.email, input.name);
    }

    if (user.status && user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Tài khoản đang bị khóa hoặc không hoạt động.');
    }
    if (await roleLocked(this.prisma, user.role)) throw new UnauthorizedException(ROLE_LOCKED_MESSAGE);

    if (user.oauthProvider !== input.provider || user.oauthSubject !== input.subject) {
      try {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: { oauthProvider: input.provider, oauthSubject: input.subject },
        });
      } catch (e) {
        // Ignore update error in dev
      }
    }

    user = await this.fillGoogleName(user, input.name);
    await this.ensureStudent(user);
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  async tokenVersion(id: number) {
    try {
      return (await this.prisma.user.findUnique({ where: { id }, select: { tokenVersion: true } }))?.tokenVersion ?? 0;
    } catch {
      return 0;
    }
  }

  async activeUser(id: number, tv: number) {
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u || u.status !== 'ACTIVE' || u.tokenVersion !== tv) return null;
    if (await roleLocked(this.prisma, u.role)) return null;
    return { id: u.id, username: u.username, name: u.name, email: u.email, role: u.role };
  }

  async revokeTokens(id: number, tv: number) {
    // chỉ hủy nếu token còn là phiên hiện hành (tránh token cũ đã hết hiệu lực đá phiên mới)
    await this.prisma.user.updateMany({ where: { id, tokenVersion: tv }, data: { tokenVersion: { increment: 1 } } }).catch(() => null);
    clearAuthCache();
  }

  async me(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new UnauthorizedException('Tài khoản không còn tồn tại.');
    return { id: user.id, username: user.username, name: user.name, email: user.email, role: user.role };
  }
}
