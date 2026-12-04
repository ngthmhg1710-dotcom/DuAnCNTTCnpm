import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { getParticipationTier } from '../common/participation-tier';
import { earnedPoints } from '../common/scoring';
import { AlertsService } from '../alerts/alerts.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { DECLARATION_STATUS_LABEL } from '../common/declaration-status.util';

export type Filters = { semesterId?: number; className?: string; cohort?: string; category?: string };
export type Report = { title: string; columns: string[]; rows: (string | number)[][] };
export const REPORT_TYPES = ['students', 'history', 'by-semester', 'low-participation', 'verification'] as const;

export const FLAG_LABEL = {
  LOW_PARTICIPATION: 'Tham gia thấp',
  NO_ACTIVITY: 'Chưa có hoạt động trong học kỳ',
  MISSING_GROUP: 'Chưa hoàn thành nhóm tiêu chí',
  BELOW_TARGET: 'Chưa đạt mức mục tiêu',
  MANY_PENDING: 'Nhiều khai báo chờ xử lý',
} as const;

const PART_LABEL: Record<string, string> = { REGISTERED: 'Đã đăng ký', ATTENDED: 'Đã tham gia', ABSENT: 'Vắng' };
const fmt = (d?: Date | null) => (d ? d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '');
const countBy = <T,>(list: T[], key: (x: T) => string | null | undefined) => {
  const m = new Map<string, number>();
  for (const x of list) { const k = key(x) || 'Chưa có'; m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
};
// Trạng thái hoạt động suy ra từ cờ + ngày, trùng với ActivitiesService.present.
const activityStatus = (a: { cancelled: boolean; published: boolean; hidden: boolean; endAt: Date | null; closed: boolean }, now: Date) =>
  a.cancelled ? 'Đã hủy' : !a.published ? 'Nháp' : a.hidden ? 'Đã ẩn' : a.endAt && a.endAt < now ? 'Đã kết thúc' : a.closed ? 'Đóng đăng ký' : 'Đang mở';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService, private alerts: AlertsService, private notifications: NotificationsService, private mail: MailService) {}

  async overview() {
    const [students, activities, participations, declarations] = await Promise.all([
      this.prisma.student.count(),
      this.prisma.activity.count(),
      this.prisma.participation.count(),
      this.prisma.declaration.count({ where: { status: { not: 'DRAFT' } } })
    ]);

    const byCategory = await this.prisma.activity.groupBy({
      by: ['category'],
      _count: { _all: true },
      orderBy: { _count: { id: 'desc' } }
    });

    const byDeclarationStatus = await this.prisma.declaration.groupBy({
      by: ['status'],
      where: { status: { not: 'DRAFT' } },
      _count: { _all: true }
    });

    return {
      summary: { students, activities, participations, declarations },
      byCategory: byCategory.map(x => ({ category: x.category, value: x._count._all })),
      byDeclarationStatus: byDeclarationStatus.map(x => ({ status: x.status, value: x._count._all }))
    };
  }

  // Giá trị có thật trong dữ liệu để đổ vào các ô lọc (không dùng danh sách cứng).
  async filterOptions() {
    const [semesters, students, acts] = await Promise.all([
      this.prisma.semester.findMany({ orderBy: { startDate: 'desc' } }),
      this.prisma.student.findMany({ select: { className: true, cohort: true } }),
      this.prisma.activity.findMany({ select: { category: true }, distinct: ['category'] }),
    ]);
    const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort();
    return {
      semesters: semesters.map((s) => ({ id: s.id, name: `${s.name} ${s.year}`, isCurrent: s.isCurrent })),
      classes: uniq(students.map((s) => s.className)),
      cohorts: uniq(students.map((s) => s.cohort)),
      categories: uniq(acts.map((a) => a.category)),
    };
  }

  private studentWhere(f: Filters) {
    return { ...(f.className ? { className: f.className } : {}), ...(f.cohort ? { cohort: f.cohort } : {}) };
  }

  // Số liệu dashboard theo bộ lọc. Không có semesterId = mọi học kỳ.
  async dashboard(f: Filters = {}) {
    const now = new Date();
    const sw = this.studentWhere(f);
    const [semesters, students, acts, parts, decls, { flagged }] = await Promise.all([
      this.prisma.semester.findMany({ orderBy: { startDate: 'asc' } }),
      this.prisma.student.findMany({ where: sw, select: { className: true, cohort: true } }),
      this.prisma.activity.findMany({ where: f.category ? { category: f.category } : undefined }),
      // Lượt tham gia chỉ tính hoạt động đã công bố, chưa hủy, của sinh viên trong bộ lọc.
      this.prisma.participation.findMany({
        where: { student: sw, activity: { published: true, cancelled: false, ...(f.category ? { category: f.category } : {}) } },
        select: { status: true, activity: { select: { startAt: true } }, student: { select: { className: true, cohort: true } } },
      }),
      this.prisma.declaration.findMany({ where: { student: sw, status: { not: 'DRAFT' } }, select: { status: true } }),
      this.evaluate(f.semesterId, sw), // chạy song song với các truy vấn trên để dashboard nhanh hơn
    ]);
    const sem = f.semesterId ? semesters.find((x) => x.id === f.semesterId) : null;
    const inSem = (d: Date, s = sem) => !s || (d >= s.startDate && d <= s.endDate);
    const actsIn = acts.filter((a) => inSem(a.startAt));
    const partsIn = parts.filter((p) => inSem(p.activity.startAt));
    const attended = partsIn.filter((p) => p.status === 'ATTENDED');
    const held = partsIn.filter((p) => p.activity.startAt <= now); // chỉ hoạt động đã đến giờ mới tính tỷ lệ

    const month = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const byMonth = countBy(actsIn, (a) => month(a.startAt))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((x) => ({ name: `${x.name.slice(5)}/${x.name.slice(0, 4)}`, value: x.value }));
    const group = (key: 'className' | 'cohort') =>
      [...new Set(students.map((s) => s[key] || 'Chưa có'))]
        .map((name) => ({
          name,
          students: students.filter((s) => (s[key] || 'Chưa có') === name).length,
          attended: attended.filter((p) => (p.student[key] || 'Chưa có') === name).length,
        }))
        .sort((a, b) => b.students - a.students);

    return {
      semester: sem ? `${sem.name} ${sem.year}` : 'Tất cả học kỳ',
      students: students.length,
      activities: actsIn.length,
      participations: partsIn.length,
      attended: attended.length,
      participationRate: held.length ? Math.round((held.filter((p) => p.status === 'ATTENDED').length / held.length) * 100) : 0,
      pendingVerification: decls.filter((d) => d.status === 'SUBMITTED' || d.status === 'PROCESSING').length,
      needsMoreInfo: decls.filter((d) => d.status === 'NEEDS_MORE_INFO').length,
      attentionCount: flagged.length,
      // Sinh viên có điểm rèn luyện ước tính thấp hơn mục tiêu (cờ BELOW_TARGET), tính trên số sinh viên trong bộ lọc.
      belowTargetCount: flagged.filter((r) => r.flags.some((fl) => fl.code === 'BELOW_TARGET')).length,
      belowTargetRate: students.length ? Math.round((flagged.filter((r) => r.flags.some((fl) => fl.code === 'BELOW_TARGET')).length / students.length) * 100) : 0,
      byCategory: countBy(actsIn, (a) => a.category).map((x) => ({ category: x.name, value: x.value })),
      byStatus: countBy(actsIn, (a) => activityStatus(a, now)),
      byMonth,
      byClass: group('className'),
      byCohort: group('cohort'),
      bySemester: semesters.map((s) => ({
        name: `${s.name} ${s.year}`,
        activities: acts.filter((a) => inSem(a.startAt, s)).length,
        attended: parts.filter((p) => p.status === 'ATTENDED' && inSem(p.activity.startAt, s)).length,
      })),
      byDeclarationStatus: countBy(decls, (d) => DECLARATION_STATUS_LABEL[d.status]).map((x) => ({ status: x.name, value: x.value })),
    };
  }

  async report(type: (typeof REPORT_TYPES)[number], f: Filters = {}): Promise<Report> {
    const sw = this.studentWhere(f);
    const sem = f.semesterId ? await this.prisma.semester.findUnique({ where: { id: f.semesterId } }) : null;
    const inSem = (d: Date) => !sem || (d >= sem.startDate && d <= sem.endDate);
    const semName = sem ? ` – ${sem.name} ${sem.year}` : '';

    if (type === 'low-participation') {
      const { semester, students } = await this.attentionStudents(f.semesterId, sw);
      return {
        title: `Sinh viên cần quan tâm${semester ? ` – ${semester}` : ''}`,
        columns: ['MSSV', 'Họ tên', 'Lớp', 'Khóa', 'Số HĐ đã tham gia', 'Điểm ước tính', 'Mức ưu tiên', 'Lý do'],
        rows: students.map((s) => [s.mssv, s.name, s.className ?? '', s.cohort ?? '', s.activities, s.score, s.priority, s.flags.map((x) => x.reason).join('; ')]),
      };
    }

    if (type === 'verification') {
      const decls = await this.prisma.declaration.findMany({ where: { student: sw, status: { not: 'DRAFT' } }, include: { student: { include: { user: true } } }, orderBy: { submittedAt: 'desc' } });
      return {
        title: `Báo cáo xác minh khai báo${semName}`,
        columns: ['Mã', 'MSSV', 'Họ tên', 'Hoạt động', 'Đơn vị', 'Ngày gửi', 'Trạng thái', 'Người xử lý'],
        rows: decls.filter((d) => inSem(d.submittedAt)).map((d) => [d.code, d.student.mssv, d.student.user.name, d.activityName, d.unit, fmt(d.submittedAt), DECLARATION_STATUS_LABEL[d.status], d.handler ?? '']),
      };
    }

    // 3 báo cáo còn lại dựa trên lượt tham gia của hoạt động đã công bố, chưa hủy.
    const parts = (
      await this.prisma.participation.findMany({
        where: { student: sw, activity: { published: true, cancelled: false, ...(f.category ? { category: f.category } : {}) } },
        include: { activity: true, student: { include: { user: true } } },
        orderBy: { activity: { startAt: 'desc' } },
      })
    ).filter((p) => inSem(p.activity.startAt));

    if (type === 'history') {
      return {
        title: `Lịch sử hoạt động${semName}`,
        columns: ['Thời gian', 'Hoạt động', 'Loại', 'MSSV', 'Họ tên', 'Lớp', 'Trạng thái', 'Điểm'],
        rows: parts.map((p) => [fmt(p.activity.startAt), p.activity.title, p.activity.category, p.student.mssv, p.student.user.name, p.student.className ?? '', PART_LABEL[p.status] ?? p.status, p.status === 'ATTENDED' ? p.activity.points : 0]),
      };
    }

    if (type === 'students') {
      const students = await this.prisma.student.findMany({ where: sw, include: { user: true }, orderBy: { mssv: 'asc' } });
      const cfg = await this.alerts.get();
      return {
        title: `Danh sách sinh viên${semName}`,
        columns: ['MSSV', 'Họ tên', 'Lớp', 'Khóa', 'Đã đăng ký', 'Đã tham gia', 'Mức tham gia'],
        rows: students.map((s) => {
          const mine = parts.filter((p) => p.studentId === s.id);
          const attended = mine.filter((p) => p.status === 'ATTENDED').length;
          return [s.mssv, s.user.name, s.className ?? '', s.cohort ?? '', mine.length, attended, getParticipationTier(attended, cfg)];
        }),
      };
    }

    // by-semester: mỗi học kỳ × loại hoạt động
    const semesters = await this.prisma.semester.findMany({ where: sem ? { id: sem.id } : undefined, orderBy: { startDate: 'desc' } });
    const acts = await this.prisma.activity.findMany({ where: { cancelled: false, published: true, ...(f.category ? { category: f.category } : {}) } });
    const rows: (string | number)[][] = [];
    for (const s of semesters) {
      const inS = (d: Date) => d >= s.startDate && d <= s.endDate;
      for (const c of [...new Set(acts.filter((a) => inS(a.startAt)).map((a) => a.category))]) {
        const pc = parts.filter((p) => p.activity.category === c && inS(p.activity.startAt));
        const att = pc.filter((p) => p.status === 'ATTENDED').length;
        rows.push([`${s.name} ${s.year}`, c, acts.filter((a) => a.category === c && inS(a.startAt)).length, pc.length, att, pc.length ? `${Math.round((att / pc.length) * 100)}%` : '0%']);
      }
    }
    return { title: 'Hoạt động theo học kỳ', columns: ['Học kỳ', 'Loại hoạt động', 'Số hoạt động', 'Lượt đăng ký', 'Đã tham gia', 'Tỷ lệ tham gia'], rows };
  }

  // Học kỳ được chọn (semesterId), hoặc học kỳ hiện tại / mới nhất.
  private async pickSemester(semesterId?: number) {
    if (semesterId) return this.prisma.semester.findUnique({ where: { id: semesterId } });
    return (
      (await this.prisma.semester.findFirst({ where: { isCurrent: true } })) ??
      (await this.prisma.semester.findFirst({ orderBy: { startDate: 'desc' } }))
    );
  }

  // Đánh giá cảnh báo theo luật (rule-based) với ngưỡng cấu hình. Chỉ để tham khảo, không đổi điểm rèn luyện.
  // Chỉ tính lượt đã điểm danh (ATTENDED) của hoạt động chưa hủy và nằm trong học kỳ.
  private async evaluate(semesterId?: number, studentWhere: object = {}) {
    const [semester, cfg] = await Promise.all([this.pickSemester(semesterId), this.alerts.get()]);
    const criteria = semester ? await this.prisma.criteria.findMany({ where: { semesterId: semester.id }, orderBy: { id: 'asc' } }) : [];
    const maxTotal = Math.min(criteria.reduce((n, c) => n + c.points, 0), 100);
    const target = Math.min(cfg.targetPoints, maxTotal); // không đòi cao hơn tổng điểm đã cấu hình
    const inSemester = { cancelled: false, ...(semester ? { startAt: { gte: semester.startDate, lte: semester.endDate } } : {}) };
    const students = await this.prisma.student.findMany({
      where: studentWhere,
      include: {
        user: true,
        participations: { where: { status: 'ATTENDED', activity: inSemester }, include: { activity: { select: { category: true, points: true } } } },
        declarations: { where: { status: { in: ['SUBMITTED', 'PROCESSING', 'NEEDS_MORE_INFO'] } }, select: { id: true } },
      },
      orderBy: { mssv: 'asc' },
    });

    const rows = students.map((s) => {
      const count = s.participations.length;
      const pending = s.declarations.length;
      const perGroup = criteria.map((c) => {
        const mine = s.participations.filter((p) => p.activity.category === c.group);
        return { c, current: mine.length, earned: earnedPoints(c.points, mine.map((p) => p.activity.points)) };
      });
      const missing = perGroup.filter((g) => g.current < g.c.requirement).map((g) => ({ group: g.c.group, name: g.c.name, current: g.current, required: g.c.requirement }));
      const score = Math.min(perGroup.reduce((n, g) => n + g.earned, 0), 100);

      const flags: { code: string; label: string; reason: string }[] = [];
      const add = (code: keyof typeof FLAG_LABEL, reason: string) => flags.push({ code, label: FLAG_LABEL[code], reason });
      if (count === 0) add('NO_ACTIVITY', 'Chưa tham gia hoạt động nào trong học kỳ');
      else if (count < cfg.lowBelow) add('LOW_PARTICIPATION', `Mới tham gia ${count} hoạt động (ngưỡng tối thiểu ${cfg.lowBelow})`);
      if (missing.length) add('MISSING_GROUP', `Còn thiếu nhóm ${missing.map((m) => `"${m.group}" (${m.current}/${m.required})`).join(', ')}`);
      if (target > 0 && score < target) add('BELOW_TARGET', `Điểm ước tính ${score}, thấp hơn mục tiêu ${target}`);
      if (pending >= cfg.manyPending) add('MANY_PENDING', `Có ${pending} khai báo đang chờ xử lý (từ ${cfg.manyPending} trở lên)`);
      return { student: s, count, pending, missing, score, flags, priority: flags.length >= 3 ? 'Cao' : flags.length === 2 ? 'Trung bình' : 'Thấp' };
    });
    return { semester, cfg, maxTotal, target, flagged: rows.filter((r) => r.flags.length) };
  }

  async attentionStudents(semesterId?: number, studentWhere: object = {}, flag?: string) {
    const { semester, cfg, target, maxTotal, flagged } = await this.evaluate(semesterId, studentWhere);
    const shown = flag ? flagged.filter((r) => r.flags.some((f) => f.code === flag)) : flagged;
    return {
      semester: semester ? `${semester.name} ${semester.year}` : null,
      config: cfg,
      target,
      maxTotal,
      summary: Object.entries(FLAG_LABEL).map(([code, label]) => ({ code, label, count: flagged.filter((r) => r.flags.some((f) => f.code === code)).length })),
      pendingRequests: flagged.reduce((n, r) => n + r.pending, 0),
      students: shown.map((r) => ({
        id: r.student.id,
        mssv: r.student.mssv,
        name: r.student.user.name,
        className: r.student.className,
        cohort: r.student.cohort,
        activities: r.count,
        score: r.score,
        missingCriteria: r.missing.length,
        pendingRequests: r.pending,
        priority: r.priority,
        flags: r.flags,
      })),
    };
  }

  // Nhắc nhở theo luật, do cán bộ bấm gửi. Sinh viên bị gắn cờ "thiếu nhóm tiêu chí" hoặc "nguy cơ không đạt" nhận 1 nhắc nhở;
  // mỗi sinh viên không bị nhắc lại trong 7 ngày. Cán bộ nhận 1 thông báo tổng hợp (cập nhật tại chỗ nếu chưa đọc).
  async sendReminders(semesterId?: number, withEmail = false, force = false, studentIds?: number[], manual = false) {
    const { semester, flagged, target } = await this.evaluate(semesterId);
    if (!semester) throw new BadRequestException('Chưa có học kỳ để đánh giá.');
    const selected = Array.isArray(studentIds) && studentIds.length
      ? flagged.filter((r) => studentIds.includes(r.student.id))
      : flagged;
    const key = `remind-${semester.id}`;
    let sent = 0;
    let skipped = 0;
    let emailed = 0;
    const emailErrors: string[] = [];
    const canEmail = withEmail && !!this.mail.provider();
    const now = new Date();
    const formatActivityTime = (startAt: Date, endAt: Date | null) => {
      const start = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(startAt);
      if (!endAt) return start;
      const end = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(endAt);
      return `${start} - ${end}`;
    };
    const tz = 'Asia/Ho_Chi_Minh';
    const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('vi-VN', { timeZone: tz, ...o }).format(d);
    const hm = (d: Date) => fmt(d, { hour: '2-digit', minute: '2-digit', hour12: false });
    const dmy = (d: Date) => fmt(d, { day: '2-digit', month: '2-digit', year: 'numeric' });
    // 08:00 - 12:00, ngày 09/12/2026 (Thứ Ba); nhiều ngày thì ghi cả hai ngày.
    const formatWhen = (start: Date, end: Date | null) => {
      const day = `${dmy(start)} (${fmt(start, { weekday: 'long' })})`;
      if (!end) return `${hm(start)}, ngày ${day}`;
      return dmy(end) === dmy(start) ? `${hm(start)} - ${hm(end)}, ngày ${day}` : `${hm(start)} ngày ${day} - ${hm(end)} ngày ${dmy(end)}`;
    };
    for (const r of selected) {
      if (r.student.user.status !== 'ACTIVE') continue;
      const recent = !force && (await this.notifications.receivedWithin(r.student.userId, key, 7));
      if (recent) { skipped++; if (!(manual && canEmail)) continue; } // thủ công + tick email: vẫn gửi mail, chỉ không tạo lại thông báo trong app // force: cán bộ chủ động gửi lại, bỏ qua giới hạn 7 ngày
      const missingGroups = r.missing.map((m) => m.group);
      const suggestions = missingGroups.length
        ? await this.prisma.activity.findMany({
            where: {
              category: { in: missingGroups },
              published: true,
              hidden: false,
              cancelled: false,
              closed: false,
              registrable: true,
              startAt: { gte: now },
              participations: { none: { studentId: r.student.id } },
            },
            orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
            take: 10,
          })
        : [];
      const uniqueSuggestions = suggestions.filter((activity, index, all) => all.findIndex((item) => item.id === activity.id) === index);
      const statusLines = [
        `Tình trạng: ${r.count} hoạt động đã tham gia; điểm ước tính ${r.score}/${target || 100}; thiếu ${r.missing.length} nhóm tiêu chí`,
        ...r.flags.map((f) => `- ${f.label}: ${f.reason}`),
      ];
      const suggestionLines = uniqueSuggestions.length
        ? [
            `Hoạt động đề xuất trong tương lai (${uniqueSuggestions.length}):`,
            ...uniqueSuggestions.map((a) => `- ${a.title} | ${a.category}${a.location ? ` | Địa điểm: ${a.location}` : ''} | ${formatActivityTime(a.startAt, a.endAt)} | ${a.points} điểm${a.ruleCode ? ` | Quy chế: ${a.ruleCode}` : ''}`),
          ]
        : ['Hoạt động đề xuất trong tương lai: Hiện chưa có hoạt động phù hợp.'];
      const appMessage = `${statusLines.join('\n')}\n\n${suggestionLines.join('\n')}\n\nĐiểm hiển thị chỉ để tham khảo.`;
      const programs = uniqueSuggestions.length
        ? uniqueSuggestions.map((a, i) => [
            `${i + 1}. ${a.title}`,
            `Nhóm tiêu chí: ${a.category}${a.ruleCode ? ` (Quy chế: ${a.ruleCode})` : ''}`,
            `Thời gian: ${formatWhen(a.startAt, a.endAt)}`,
            ...(a.location ? [`Địa điểm: ${a.location}`] : []),
            `Điểm rèn luyện: ${a.points} điểm`,
          ].join('\n')).join('\n\n')
        : 'Hiện chưa có hoạt động phù hợp. Sinh viên vui lòng theo dõi thông tin Hoạt động/Sự kiện của Khoa tại Fanpage.';
      const emailMessage = [
        `Thân gửi sinh viên ${r.student.user.name},`,
        `Căn cứ vào tình trạng điểm rèn luyện của sinh viên đến thời điểm hiện tại:\n${statusLines.join('\n')}`,
        'Khoa CNTT thông tin đến sinh viên các hoạt động sắp diễn ra để sinh viên đăng ký tham gia cải thiện điểm rèn luyện, hỗ trợ cho kế hoạch học tập trong thời gian tới. Sinh viên sắp xếp thời gian tham gia các chương trình sau đây:',
        programs,
        'SINH VIÊN LƯU Ý: VUI LÒNG XEM LẠI TÌNH TRẠNG ĐIỂM RÈN LUYỆN TRƯỚC KHI KẾT THÚC HỌC KỲ VÀ ĐĂNG KÝ THAM GIA CÁC HOẠT ĐỘNG TRÊN HỆ THỐNG ĐỂ CẢI THIỆN. Điểm hiển thị chỉ để tham khảo.',
        'Trân trọng./.',
      ].join('\n\n');
      if (!recent) {
        await this.notifications.upsertUnread(r.student.userId, key, {
          title: 'Nhắc nhở hoàn thành tiêu chí rèn luyện',
          message: appMessage,
          type: 'Nhắc nhở',
          link: '/student/criteria',
        });
        sent++;
      }
      if (canEmail && r.student.user.email) {
        const m = await this.mail.send(r.student.user.email, 'Nhắc nhở hoàn thành tiêu chí rèn luyện',
          emailMessage);
        if (m.ok) emailed++; else if (emailErrors.length < 5) emailErrors.push(`${r.student.mssv}: ${m.error}`);
      }
    }
    const staff = await this.prisma.user.findMany({ where: { role: 'STAFF', status: 'ACTIVE' }, select: { id: true } });
    await Promise.all(
      staff.map((u) =>
        this.notifications.upsertUnread(u.id, 'attention-digest', {
          title: 'Có sinh viên cần quan tâm',
          message: `${flagged.length} sinh viên đang bị gắn cờ trong ${semester.name} ${semester.year}.`,
          type: 'Nhắc nhở',
          link: '/staff/attention-students',
        }),
      ),
    );
    return { flagged: flagged.length, sent, skipped, emailed, emailErrors, emailEnabled: withEmail, emailConfigured: !!this.mail.provider() };
  }

  // Cán bộ nhắc một sinh viên đăng ký hoạt động được đề xuất. Chỉ nhận mssv và activityId, nội dung do server tự dựng.
  async remindRecommendation(mssv: string, activityId: number) {
    const student = await this.prisma.student.findUnique({ where: { mssv: String(mssv ?? '').trim().toUpperCase() }, include: { user: true } });
    if (!student || student.user.status !== 'ACTIVE') throw new NotFoundException('Không tìm thấy sinh viên.');
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity || !activity.published || activity.cancelled || activity.startAt < new Date()) throw new BadRequestException('Hoạt động không còn mở để đăng ký.');
    await this.notifications.upsertUnread(student.userId, `suggest-${activity.id}`, {
      title: 'Gợi ý hoạt động phù hợp',
      message: `Cán bộ gợi ý bạn đăng ký "${activity.title}" (${activity.category}) để hoàn thiện tiêu chí rèn luyện.`,
      type: 'Nhắc nhở',
      link: `/student/activities/${activity.id}`,
    });
    return { success: true };
  }

  async recommendations(semesterId?: number) {
    const { flagged } = await this.evaluate(semesterId);
    const now = new Date();
    const results: { student: string; mssv: string; missing: string; activityId: number | null; activityTitle: string | null; category: string | null; startAt: Date | null }[] = [];

    for (const { student, missing } of flagged) {
      for (const m of missing) {
        const suggestion = await this.prisma.activity.findFirst({
          where: {
            category: m.group,
            published: true,
            hidden: false,
            startAt: { gte: now },
            cancelled: false,
            participations: { none: { studentId: student.id } }, // đã đăng ký/tham gia rồi thì không gợi ý lại
          },
          orderBy: { startAt: 'asc' },
        });
        results.push({
          student: student.user.name,
          mssv: student.mssv,
          missing: m.group,
          activityId: suggestion?.id ?? null,
          activityTitle: suggestion?.title ?? null,
          category: suggestion?.category ?? null,
          startAt: suggestion?.startAt ?? null,
        });
      }
    }
    return results;
  }
}
