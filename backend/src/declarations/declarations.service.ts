import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DeclarationStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { declarationStatusLabel } from '../common/declaration-status.util';
import { NotificationsService } from '../notifications/notifications.service';
import { ReviewDeclarationDto } from './dto/review-declaration.dto';

type DeclarationInput = {
  activityId?: number;
  external?: { name?: string; unit?: string; type?: string; startDate?: string; location?: string };
  content?: string;
  description?: string;
  files?: { name: string; data: string }[];
  draft?: boolean;
};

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

  // Kiểm tra và dựng dữ liệu của một khai báo (dùng chung cho tạo mới và sửa bản nháp).
  // excludeCode: bỏ qua chính khai báo đang sửa khi kiểm tra trùng.
  private async prepare(dto: DeclarationInput, studentId: number, excludeCode?: string) {
    // Hoạt động trong hệ thống: lấy thông tin từ hoạt động. Hoạt động ngoài Khoa (không có activityId): sinh viên tự nhập.
    const ext = dto.external;
    const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); // YYYY-MM-DD
    const str = (v: unknown) => String(v ?? '').trim();
    // Bản nháp không tính vào kiểm tra trùng; khai báo bị từ chối thì được khai báo lại.
    const notSelf = { status: { notIn: ['REJECTED', 'DRAFT'] as any }, ...(excludeCode ? { code: { not: excludeCode } } : {}) };
    let activityName: string, unit: string, info: Record<string, any>;
    if (dto.activityId) {
      const activityId = Number(dto.activityId);
      if (!Number.isInteger(activityId) || activityId < 1) throw new BadRequestException('Hoạt động không hợp lệ.');
      const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
      if (!activity || !activity.published || activity.hidden || activity.cancelled) throw new BadRequestException('Hoạt động không tồn tại hoặc đã bị hủy.');
      if (activity.startAt > new Date()) throw new BadRequestException('Hoạt động chưa diễn ra, chưa thể khai báo.');
      if (await this.prisma.participation.count({ where: { studentId, activityId, status: 'ATTENDED' } })) {
        throw new BadRequestException('Bạn đã được ghi nhận tham gia hoạt động này, không cần khai báo.');
      }
      const dup = await this.prisma.declaration.findFirst({
        where: { studentId, ...notSelf, details: { path: ['activityId'], equals: activityId } },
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
        where: { studentId, ...notSelf, activityName, details: { path: ['startDate'], equals: String(ext.startDate) } },
        select: { code: true },
      });
      if (dup) throw new BadRequestException(`Bạn đã khai báo hoạt động này (${dup.code}).`);
      const type = str(ext.type);
      if (type && !(await this.prisma.category.findUnique({ where: { type_name: { type: 'CRITERIA_GROUP', name: type } } }))) {
        throw new BadRequestException('Loại hoạt động phải là một nhóm tiêu chí có trong hệ thống.');
      }
      info = { external: true, type: type || 'Khác', startDate: String(ext.startDate), location: str(ext.location) || undefined };
    }
    return {
      activityName,
      unit,
      details: { ...info, content: dto.content, description: dto.description, files: Array.isArray(dto.files) ? dto.files.slice(0, 3) : [] },
    };
  }

  private async studentOf(userId: number) {
    const student = await this.prisma.student.findUnique({ where: { userId } });
    if (!student) throw new BadRequestException('Không tìm thấy thông tin sinh viên.');
    return student;
  }

  // Tạo khai báo mới. draft = true thì lưu nháp: chưa gửi cho cán bộ, chưa báo cán bộ.
  async create(dto: DeclarationInput, studentUserId: number) {
    const student = await this.studentOf(studentUserId);
    const fields = await this.prepare(dto, student.id);

    const count = await this.prisma.declaration.count();
    const code = `KB-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;

    const declaration = await this.prisma.declaration.create({
      data: { code, studentId: student.id, ...fields, status: dto.draft ? 'DRAFT' : 'SUBMITTED' },
      include: { student: { include: { user: true } } },
    });

    if (!dto.draft) await this.notifyStaffPending();
    return this.present(declaration);
  }

  // Sinh viên sửa bản nháp của mình. submit = true thì gửi đi cho cán bộ.
  async update(code: string, dto: DeclarationInput & { submit?: boolean }, studentUserId: number) {
    const student = await this.studentOf(studentUserId);
    const found = await this.prisma.declaration.findUnique({ where: { code } });
    if (!found || found.studentId !== student.id) throw new NotFoundException('Không tìm thấy khai báo.');
    if (found.status !== 'DRAFT') throw new BadRequestException('Chỉ sửa được khai báo đang ở dạng nháp.');
    const fields = await this.prepare(dto, student.id, code);
    const declaration = await this.prisma.declaration.update({
      where: { code },
      data: { ...fields, status: dto.submit ? 'SUBMITTED' : 'DRAFT', ...(dto.submit ? { submittedAt: new Date() } : {}) },
      include: { student: { include: { user: true } } },
    });
    if (dto.submit) await this.notifyStaffPending();
    return this.present(declaration);
  }

  // Sinh viên xóa bản nháp của mình. Khai báo đã gửi thì không xóa được.
  async remove(code: string, studentUserId: number) {
    const student = await this.studentOf(studentUserId);
    const found = await this.prisma.declaration.findUnique({ where: { code } });
    if (!found || found.studentId !== student.id) throw new NotFoundException('Không tìm thấy khai báo.');
    if (found.status !== 'DRAFT') throw new BadRequestException('Chỉ xóa được khai báo đang ở dạng nháp.');
    await this.prisma.declaration.delete({ where: { code } });
    return { success: true };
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
      where: { status: { not: 'DRAFT' } }, // bản nháp chỉ chủ khai báo thấy
      include: { student: { include: { user: true } } },
      orderBy: { submittedAt: 'desc' },
    });
    return declarations.map((d) => this.present(d));
  }

  // Sinh viên chỉ xem được khai báo của chính mình; cán bộ/admin không thấy bản nháp.
  async detail(code: string, viewer?: { id: number; role: string }) {
    const declaration = await this.findOrThrow(code);
    if (viewer?.role === 'STUDENT' && declaration.student.userId !== viewer.id) throw new NotFoundException('Không tìm thấy khai báo.');
    if (viewer?.role !== 'STUDENT' && declaration.status === 'DRAFT') throw new NotFoundException('Không tìm thấy khai báo.');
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

    // Xác minh khai báo hoạt động trong hệ thống = ghi nhận đã tham gia (cộng số hoạt động và điểm theo hoạt động).
    // ponytail: khai báo ngoài Khoa (không có activityId) chưa có điểm, cần quy ước cách tính.
    const activityId = (declaration.details as any)?.activityId;
    if (dto.action === 'approve' && activityId) {
      await this.prisma.participation.upsert({
        where: { studentId_activityId: { studentId: declaration.studentId, activityId } },
        update: { status: 'ATTENDED', joinedAt: new Date() },
        create: { studentId: declaration.studentId, activityId, status: 'ATTENDED', joinedAt: new Date() },
      });
    }

    // Khai báo ngoài Khoa: lưu điểm cán bộ nhập (mặc định 5) vào chi tiết khai báo để tính vào tiến độ tiêu chí.
    const info = (declaration.details ?? {}) as any;
    if (dto.action === 'approve' && info.external) {
      await this.prisma.declaration.update({ where: { code }, data: { details: { ...info, points: dto.points ?? info.points ?? 5 } } });
    }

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
