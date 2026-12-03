import { fold } from '../common/text';
import { Controller, Get, NotFoundException, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

const roleLabel: Record<string, string> = { ADMIN: 'Admin', STAFF: 'Cán bộ', STUDENT: 'Sinh viên' };

const present = (l: Prisma.AuditLogGetPayload<{ include: { user: true } }>) => ({
  id: l.id,
  time: l.createdAt,
  user: l.user?.name ?? l.detail ?? 'Không xác định',
  role: l.user ? roleLabel[l.user.role] : '—',
  action: l.action,
  object: l.object,
  objectId: l.objectId,
  status: l.status === 'SUCCESS' ? 'Thành công' : 'Thất bại',
  detail: l.detail,
  before: l.before,
  after: l.after,
});

@Controller('audit-logs')
@UseGuards(SessionAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AuditController {
  constructor(private prisma: PrismaService) {}

  // Lọc ở server: q (tên người dùng/chi tiết/mã đối tượng), role, object, action, from/to (yyyy-mm-dd, giờ VN), phân trang.
  @Get()
  async list(@Query() q: Record<string, string>) {
    const page = Math.max(1, Number(q.page) || 1);
    const size = Math.min(200, Number(q.size) || 50);
    const where: Prisma.AuditLogWhereInput = {
      object: q.object || undefined,
      action: q.action || undefined,
      user: q.role ? { role: q.role as Role } : undefined,
      createdAt: {
        gte: /^\d{4}-\d\d-\d\d$/.test(q.from ?? '') ? new Date(`${q.from}T00:00:00+07:00`) : undefined,
        lte: /^\d{4}-\d\d-\d\d$/.test(q.to ?? '') ? new Date(`${q.to}T23:59:59.999+07:00`) : undefined,
      },
    };
    if (q.q?.trim()) {
      // Tìm không phân biệt hoa/thường và dấu: Postgres không bỏ dấu sẵn nên lọc trong bộ nhớ trên các bản ghi đã qua bộ lọc còn lại.
      // ponytail: tối đa 20.000 bản ghi gần nhất; nhiều hơn thì cài extension unaccent và lọc ở DB.
      const key = fold(q.q);
      const cand = await this.prisma.auditLog.findMany({ where, select: { id: true, detail: true, objectId: true, user: { select: { name: true } } }, orderBy: { id: 'desc' }, take: 20000 });
      where.id = { in: cand.filter((r) => fold(`${r.user?.name ?? ''} ${r.detail ?? ''} ${r.objectId ?? ''}`).includes(key)).map((r) => r.id) };
    }
    const [total, logs, objects, actions] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({ where, include: { user: true }, orderBy: { id: 'desc' }, skip: (page - 1) * size, take: size }),
      this.prisma.auditLog.findMany({ distinct: ['object'], select: { object: true } }),
      this.prisma.auditLog.findMany({ distinct: ['action'], select: { action: true } }),
    ]);
    return { total, page, size, items: logs.map(present), objects: objects.map((o) => o.object), actions: actions.map((a) => a.action) };
  }

  // Lịch sử đăng nhập thành công của một tài khoản (từ audit log), mới nhất trước.
  @Get('logins/:userId')
  async logins(@Param('userId', ParseIntPipe) userId: number) {
    const rows = await this.prisma.auditLog.findMany({ where: { userId, action: 'LOGIN', status: 'SUCCESS' }, orderBy: { id: 'desc' }, take: 10, select: { id: true, createdAt: true, detail: true } });
    return rows.map((r) => ({ id: r.id, time: r.createdAt, detail: r.detail }));
  }

  @Get(':id')
  async one(@Param('id', ParseIntPipe) id: number) {
    const l = await this.prisma.auditLog.findUnique({ where: { id }, include: { user: true } });
    if (!l) throw new NotFoundException('Không tìm thấy bản ghi.');
    return present(l);
  }
}
