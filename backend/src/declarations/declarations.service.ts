import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DeclarationStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { declarationStatusLabel } from '../common/declaration-status.util';
import { NotificationsService } from '../notifications/notifications.service';
import { ReviewDeclarationDto } from './dto/review-declaration.dto';

@Injectable()
export class DeclarationsService {
  constructor(private prisma: PrismaService, private notifications: NotificationsService) {}

  private present(d: any) {
    return {
      code: d.code,
      student: d.student.user.name,
      mssv: d.student.mssv,
      activity: d.activityName,
      unit: d.unit,
      submittedDate: d.submittedAt,
      status: declarationStatusLabel(d.status),
      handler: d.handler ?? '—',
      reviewNote: d.reviewNote ?? null,
      ...((d.details as object) ?? {}),
    };
  }

  async create(dto: { activityId?: number; external?: { name?: string; unit?: string; type?: string; startDate?: string; location?: string }; content?: string; description?: string; files?: { name: string; data: string }[] }, studentUserId: number) {
    const student = await this.prisma.student.findUnique({ where: { userId: studentUserId } });
    if (!student) throw new BadRequestException('Không tìm thấy thông tin sinh viên.');

    // Hoạt động trong hệ thống: lấy thông tin từ hoạt động. Hoạt động ngoài Khoa (không có activityId): sinh viên tự nhập.
    const ext = dto.external;
    const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); // YYYY-MM-DD
    const str = (v: unknown) => String(v ?? '').trim();
    let activityName: string, unit: string, info: Record<string, any>;
    if (dto.activityId) {
      const activityId = Number(dto.activityId);
      if (!Number.isInteger(activityId) || activityId < 1) throw new BadRequestException('Hoạt động không hợp lệ.');
      const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
      if (!activity || !activity.published || activity.cancelled) throw new BadRequestException('Hoạt động không tồn tại hoặc đã bị hủy.');
      if (await this.prisma.participation.count({ where: { studentId: student.id, activityId, status: 'ATTENDED' } })) {
        throw new BadRequestException('Bạn đã được ghi nhận tham gia hoạt động này, không cần khai báo.');
      }
      const dup = await this.prisma.declaration.findFirst({
        where: { studentId: student.id, status: { not: 'REJECTED' }, details: { path: ['activityId'], equals: activityId } },
        select: { code: true },
      });
      if (dup) throw new BadRequestException(`Bạn đã khai báo hoạt động này (${dup.code}).`);
      activityName = activity.title;
      unit = activity.unit || 'Khoa Công nghệ thông tin';
      info = { activityId, type: activity.category, startDate: day(activity.startAt), endDate: activity.endAt ? day(activity.endAt) : undefined, location: activity.location ?? undefined };
    } else {
      activityName = str(ext?.name);
      unit = str(ext?.unit);
      if (!activityName || !unit) throw new BadRequestException('Vui lòng nhập tên hoạt động và đơn vị tổ chức.');
      if (!ext?.startDate || isNaN(+new Date(ext.startDate))) throw new BadRequestException('Vui lòng nhập ngày tham gia hợp lệ.');
      if (new Date(ext.startDate) > new Date()) throw new BadRequestException('Ngày tham gia không được ở tương lai.');
      const dup = await this.prisma.declaration.findFirst({
        where: { studentId: student.id, status: { not: 'REJECTED' }, activityName, details: { path: ['startDate'], equals: String(ext.startDate) } },
        select: { code: true },
      });
      if (dup) throw new BadRequestException(`Bạn đã khai báo hoạt động này (${dup.code}).`);
      const type = str(ext.type);
      if (type && !(await this.prisma.category.findUnique({ where: { type_name: { type: 'CRITERIA_GROUP', name: type } } }))) {
        throw new BadRequestException('Loại hoạt động phải là một nhóm tiêu chí có trong hệ thống.');
      }
      info = { external: true, type: type || 'Khác', startDate: String(ext.startDate), location: str(ext.location) || undefined };
    }

    const count = await this.prisma.declaration.count();
    const code = `KB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const declaration = await this.prisma.declaration.create({
      data: {
        code,
        studentId: student.id,
        activityName,
        unit,
        status: 'SUBMITTED',
        details: {
          ...info,
          content: dto.content,
          description: dto.description,
          files: Array.isArray(dto.files) ? dto.files.slice(0, 3) : [],
        },
      },
      include: { student: { include: { user: true } } },
    });

    await this.notifyStaffPending();
    return this.present(declaration);
  }

  // Báo cán bộ có khai báo chờ xác minh. Mỗi cán bộ chỉ có 1 thông báo chưa đọc loại này, cập nhật số lượng thay vì tạo thêm.
  private async notifyStaffPending() {
    try {
      const [pending, staff] = await Promise.all([
        this.prisma.declaration.count({ where: { status: { in: ['SUBMITTED', 'PROCESSING'] } } }),
        this.prisma.user.findMany({ where: { role: 'STAFF', status: 'ACTIVE' }, select: { id: true } }),
      ]);
      await Promise.all(
        staff.map((u) =>
          this.notifications.upsertUnread(u.id, 'decl-pending', {
            title: 'Có khai báo chờ xác minh',
            message: `Hiện có ${pending} khai báo của sinh viên đang chờ xử lý.`,
            type: 'Xác minh',
            link: '/staff/verifications',
          }),
        ),
      );
    } catch {
      // lỗi gửi thông báo không được làm hỏng việc nộp khai báo
    }
  }

  async listForStudent(userId: number) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) return [];
    const declarations = await this.prisma.declaration.findMany({
      where: { studentId: student.id },
      include: { student: { include: { user: true } } },
      orderBy: { submittedAt: 'desc' },
    });
    return declarations.map((d) => this.present(d));
  }

  async list() {
    const declarations = await this.prisma.declaration.findMany({
      include: { student: { include: { user: true } } },
      orderBy: { submittedAt: 'desc' },
    });
    return declarations.map((d) => this.present(d));
  }

  async detail(code: string) {
    const declaration = await this.findOrThrow(code);
    return this.present(declaration);
  }

  async review(code: string, dto: ReviewDeclarationDto, handlerName: string) {
    const declaration = await this.findOrThrow(code);

    const transitions: Record<string, { from: DeclarationStatus[]; to: DeclarationStatus; requiresNote?: boolean }> = {
      receive: { from: ['SUBMITTED'], to: 'PROCESSING' },
      approve: { from: ['SUBMITTED', 'PROCESSING'], to: 'VERIFIED' },
      reject: { from: ['SUBMITTED', 'PROCESSING', 'NEEDS_MORE_INFO'], to: 'REJECTED', requiresNote: true },
      supplement: { from: ['SUBMITTED', 'PROCESSING'], to: 'NEEDS_MORE_INFO', requiresNote: true },
    };
    const transition = transitions[dto.action];
    if (!transition.from.includes(declaration.status)) {
      throw new BadRequestException(`Không thể thực hiện "${dto.action}" ở trạng thái hiện tại.`);
    }
    if (transition.requiresNote && !dto.note?.trim()) {
      throw new BadRequestException('Vui lòng nhập lý do.');
    }

    const updated = await this.prisma.declaration.update({
      where: { code },
      data: {
        status: transition.to,
        handler: handlerName,
        reviewNote: dto.note ?? declaration.reviewNote,
      },
      include: { student: { include: { user: true } } },
    });

    const notice: Record<string, [string, string]> = {
      approve: ['Xác minh', `Khai báo ${code} đã được xác minh.`],
      reject: ['Xác minh', `Khai báo ${code} bị từ chối: ${dto.note}`],
      supplement: ['Bổ sung', `Khai báo ${code} cần bổ sung: ${dto.note}`],
    };
    if (notice[dto.action]) {
      const [type, message] = notice[dto.action];
      await this.notifications.notify(updated.student.userId, 'Kết quả xử lý khai báo', message, type, `/student/declarations/${code}`);
    }
    return this.present(updated);
  }

  private async findOrThrow(code: string) {
    const declaration = await this.prisma.declaration.findUnique({
      where: { code },
      include: { student: { include: { user: true } } },
    });
    if (!declaration) throw new NotFoundException('Không tìm thấy khai báo.');
    return declaration;
  }
}
