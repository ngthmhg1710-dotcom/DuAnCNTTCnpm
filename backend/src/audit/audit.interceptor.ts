import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, from, switchMap, tap } from 'rxjs';
import { PrismaService } from '../prisma.service';

type Rule = { model?: 'activity' | 'criteria' | 'semester' | 'category' | 'integration' | 'roleDef'; setting?: string; action: string | ((req: any) => string); object: string; detail?: (req: any, res: any) => string };

const browser = (ua = '') => (/Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Khác');
const login: Rule = { action: 'LOGIN', object: 'Tài khoản', detail: (req) => `Đăng nhập tài khoản ${req.body?.username ?? req.body?.email ?? req.user?.email ?? ''} · IP ${req.ip ?? '?'} · Trình duyệt ${browser(req.headers?.['user-agent'])}` };
const declAction: Record<string, string> = { receive: 'RECEIVE', approve: 'APPROVE', reject: 'REJECT', supplement: 'REQUEST_INFO' };

const PART_LABEL: Record<string, string> = { REGISTERED: 'Đã đăng ký', ATTENDED: 'Đã tham gia', ABSENT: 'Vắng', CANCELLED: 'Hủy đăng ký' };
const alertConfigDetail = (req: any) => {
  const config = req.body ?? {};
  return `Cập nhật cấu hình cảnh báo: ngưỡng hoạt động mức thấp dưới ${config.lowBelow}, mức trung bình dưới ${config.mediumBelow}; mục tiêu ${config.targetPoints} điểm rèn luyện; cảnh báo khi có từ ${config.manyPending} khai báo chờ xử lý.`;
};

// Đổi trạng thái hoạt động (chỉ gửi cờ trạng thái) được ghi riêng để audit dễ đọc.
const SECRET = ['apiKey', 'password'];
const STATE_KEYS = ['published', 'closed', 'cancelled'];
const isStateOnly = (b: any) => {
  const keys = Object.keys(b ?? {}).filter((k) => k !== 'reason');
  return keys.length > 0 && keys.every((k) => STATE_KEYS.includes(k));
};
function activityAction(req: any) {
  const b = req.body ?? {};
  if (!isStateOnly(b)) return 'UPDATE';
  if (b.cancelled !== undefined) return b.cancelled ? 'CANCEL' : 'RESTORE';
  if (b.closed !== undefined) return b.closed ? 'CLOSE' : 'REOPEN';
  return b.published ? 'PUBLISH' : 'UNPUBLISH';
}
const activityDetail = (req: any) => {
  const detail = ({ CANCEL: 'Hủy hoạt động', RESTORE: 'Khôi phục hoạt động', CLOSE: 'Đóng đăng ký', REOPEN: 'Mở lại đăng ký', PUBLISH: 'Công bố', UNPUBLISH: 'Chuyển về nháp' } as Record<string, string>)[activityAction(req)] ?? String(req.body?.title ?? '');
  const reason = String(req.body?.reason ?? '').trim();
  return reason ? `${detail} · Lý do: ${reason}` : detail;
};

// Chỉ ghi các thao tác làm thay đổi dữ liệu/quyền. Key: "METHOD /đường-dẫn-route" (bỏ tiền tố /api).
const RULES: Record<string, Rule> = {
  'POST /auth/login': login,
  'POST /auth/oauth/google-token': login,
  'GET /auth/oauth/google/callback': login, // đăng nhập Google bằng chuyển hướng (cách web đang dùng)
  'POST /auth/users': { action: 'CREATE', object: 'Tài khoản', detail: (req) => String(req.body?.username ?? '') },
  'PATCH /auth/users/:id': { action: (req) => (req.body?.status === 'INACTIVE' ? 'LOCK' : req.body?.role ? 'CHANGE_ROLE' : 'UPDATE'), object: 'Tài khoản', detail: (req) => (req.body?.status === 'INACTIVE' ? 'Khóa tài khoản' : req.body?.role ? `Vai trò → ${req.body.role}` : '') },
  'DELETE /auth/users/:id': { action: 'DELETE', object: 'Tài khoản' },
  'POST /students/import': { action: 'IMPORT', object: 'Sinh viên', detail: (_r, res) => `Thêm ${res?.created ?? 0}, lỗi ${res?.errors?.length ?? 0}` },
  'POST /auth/logout': { action: 'REVOKE_TOKEN', object: 'Tài khoản', detail: () => 'Đăng xuất, thu hồi token' },
  'POST /activities': { action: 'CREATE', object: 'Hoạt động', detail: (req) => String(req.body?.title ?? '') },
  'PATCH /activities/:id': { model: 'activity', action: activityAction, object: 'Hoạt động', detail: activityDetail },
  'PATCH /activities/:id/visibility': { model: 'activity', action: (req) => req.body?.hidden ? 'HIDE' : 'UNHIDE', object: 'Hoạt động', detail: (req) => req.body?.hidden ? 'Ẩn khỏi sinh viên' : 'Hiện cho sinh viên' },
  'DELETE /activities/:id': { action: 'DELETE', object: 'Hoạt động' },
  'POST /semesters': { action: 'CREATE', object: 'Học kỳ', detail: (req) => `${req.body?.name ?? ''} ${req.body?.year ?? ''}` },
  'PATCH /semesters/:id': { model: 'semester', action: 'UPDATE', object: 'Học kỳ' },
  'POST /semesters/:id/current': { action: 'SET_CURRENT', object: 'Học kỳ', detail: (_req, res) => `Đặt học kỳ ${res?.name ?? ''} năm học ${res?.year ?? ''} làm học kỳ hiện tại.` },
  'DELETE /semesters/:id': { action: 'DELETE', object: 'Học kỳ' },
  'POST /criteria': { action: 'CREATE', object: 'Tiêu chí', detail: (req) => String(req.body?.name ?? '') },
  'PATCH /criteria/:id': { model: 'criteria', action: 'UPDATE', object: 'Tiêu chí' },
  'DELETE /criteria/:id': { action: 'DELETE', object: 'Tiêu chí' },
  'POST /categories': { action: 'CREATE', object: 'Danh mục', detail: (req) => `${req.body?.type ?? ''}: ${req.body?.name ?? ''}` },
  'PATCH /categories/:id': { model: 'category', action: 'UPDATE', object: 'Danh mục', detail: (req) => `Đổi tên → ${req.body?.name ?? ''}` },
  'DELETE /categories/:id': { action: 'DELETE', object: 'Danh mục' },
  'POST /analytics/recommendations/remind': { action: 'REMIND', object: 'Thông báo', detail: (req) => `Gợi ý hoạt động #${req.body?.activityId} cho ${req.body?.mssv ?? ''}` },
  'PUT /alert-settings': { setting: 'alerts', action: 'UPDATE', object: 'Cấu hình cảnh báo', detail: alertConfigDetail },
  'POST /analytics/reminders': { action: 'REMIND', object: 'Thông báo', detail: (req, res) => `Nhắc nhở sinh viên${req.query?.force === 'true' ? ' (gửi lại, bỏ giới hạn 7 ngày)' : ''}${Array.isArray(req.body?.studentIds) ? ` (đã chọn ${req.body.studentIds.length} sinh viên)` : ' (tất cả sinh viên bị gắn cờ)'}: gửi ${res?.sent ?? 0}, bỏ qua ${res?.skipped ?? 0} (đã nhắc trong 7 ngày), ${res?.flagged ?? 0} bị gắn cờ` },
  'POST /messages/send': { action: 'SEND', object: 'Thông báo', detail: (req, res) => `Gửi tới ${res?.students ?? 0} sinh viên của ${req.body?.activityIds?.length ?? 0} hoạt động (hệ thống ${res?.app ?? 0}, email ${res?.email ?? 0}, email lỗi ${res?.emailFailedCount ?? 0}): ${String(req.body?.subject ?? '').slice(0, 80)}` },
  'POST /jobs/run': { action: 'AUTO_REMIND', object: 'Thông báo', detail: (_r, res) => res ? `Tự động: nhắc ${res.activities?.length ?? 0} hoạt động${res.criteria && !res.criteria.error ? `, nhắc tiêu chí ${res.criteria.sent ?? 0} sinh viên` : ''}` : 'Bị từ chối (sai/thiếu khóa)' },
  'PUT /alert-settings/reminders': { setting: 'reminders', action: 'UPDATE', object: 'Cấu hình nhắc nhở', detail: (req) => `Tự động: ${req.body?.auto ? 'bật' : 'tắt'}, kèm email: ${req.body?.email ? 'bật' : 'tắt'}` },
  'POST /notifications': { action: 'CREATE', object: 'Thông báo', detail: (req) => String(req.body?.title ?? '') },
  'POST /integrations': { action: 'CREATE', object: 'Tích hợp', detail: (req) => String(req.body?.name ?? '') },
  'PATCH /integrations/:id': { model: 'integration', action: 'UPDATE', object: 'Tích hợp' },
  'DELETE /integrations/:id': { action: 'DELETE', object: 'Tích hợp' },
  // Hệ thống bên ngoài đẩy dữ liệu (không đăng nhập nên không có người thực hiện): ghi cả thành công lẫn bị từ chối.
  'POST /partner/ingest/:dataType': { action: 'PUSH', object: 'Tích hợp', detail: (req, res) => `Hệ thống bên ngoài đẩy ${req.params?.dataType}: ${res ? `${res.success}/${res.records} bản ghi thành công, ${res.failed} lỗi` : 'bị từ chối'}` },
  'POST /integrations/errors/:id/retry': { action: 'RETRY', object: 'Tích hợp', detail: (_r, res) => `Thử lại bản ghi lỗi: ${res?.message ?? ''}` },
  'POST /integrations/sync-history/:id/retry': { action: 'RETRY', object: 'Tích hợp', detail: (_r, res) => `Thử lại lần đồng bộ: xử lý ${res?.resolved ?? 0}/${res?.total ?? 0}, còn lỗi ${res?.stillFailing ?? 0}` },
  'POST /integrations/:id/test': { action: 'TEST', object: 'Tích hợp', detail: (_r, res) => `Kiểm tra kết nối: ${res?.ok === false ? 'không thành công' : 'đã gửi'}` },
  'POST /integrations/:id/sync': { action: 'SYNC', object: 'Tích hợp', detail: (_r, res) => `${res?.status ?? ''}: ${res?.success ?? 0}/${res?.records ?? 0}` },
  'POST /roles': { action: 'CREATE', object: 'Vai trò', detail: (req) => String(req.body?.name ?? '') },
  'PATCH /roles/:id': { model: 'roleDef', action: 'UPDATE', object: 'Vai trò' },
  'DELETE /roles/:id': { action: 'DELETE', object: 'Vai trò' },
  // Điểm danh quyết định điểm rèn luyện nên mọi lần đổi trạng thái đều ghi: ai đổi, sinh viên nào, hoạt động nào, từ gì sang gì.
  'PATCH /participations/:id': {
    action: (req) => (req.body?.status === 'CANCELLED' ? 'CANCEL' : 'UPDATE'),
    object: 'Điểm danh',
    detail: (req, res) =>
      `${PART_LABEL[res?.previousStatus] ?? '?'} → ${PART_LABEL[req.body?.status] ?? String(req.body?.status ?? '')}${res?.mssv ? ` · ${res.mssv}` : ''}${res?.activityTitle ? ` · ${res.activityTitle}` : ''}`,
  },
  'POST /participations/import': { action: 'IMPORT', object: 'Điểm danh', detail: (req, res) => `HĐ ${req.body?.activityId}: cập nhật ${res?.updated ?? 0}, thêm ${res?.created ?? 0}, lỗi ${res?.errors?.length ?? 0}` },
  'POST /participations': { action: 'REGISTER', object: 'Hoạt động' },
  'DELETE /participations/:activityId': { action: 'CANCEL', object: 'Hoạt động' },
  'POST /declarations': { action: 'CREATE', object: 'Minh chứng', detail: (req) => String(req.body?.external?.name ?? (req.body?.activityId ? `Hoạt động #${req.body.activityId}` : '')) },
  'PUT /declarations/:code': { action: (req) => (req.body?.submit ? 'CREATE' : 'UPDATE'), object: 'Minh chứng', detail: (req) => (req.body?.submit ? 'Gửi khai báo từ bản nháp' : 'Lưu nháp khai báo') },
  'DELETE /declarations/:code': { action: 'DELETE', object: 'Minh chứng', detail: () => 'Xóa bản nháp khai báo' },
  'PATCH /declarations/:code': { action: (req) => declAction[req.body?.action] ?? 'UPDATE', object: 'Minh chứng', detail: (req) => String(req.body?.note ?? '') },
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest();
    const rule = RULES[`${req.method} ${String(req.route?.path ?? '').replace(/^\/api/, '')}`];
    if (!rule) return next.handle();
    // Với rule có `model`, đọc bản ghi trước khi sửa để lưu giá trị trước/sau của các trường bị đổi.
    const id = Number(req.params?.id);
    const db = this.prisma as any;
    const loadBefore = rule.setting
      ? db.setting.findUnique({ where: { key: rule.setting } }).then((r: any) => r?.value ?? {}).catch(() => null)
      : rule.model && id ? db[rule.model].findUnique({ where: { id } }).catch(() => null) : Promise.resolve(null);
    return from(loadBefore).pipe(
      switchMap((row: any) => {
        const diff = row ? this.diff(row, req.body ?? {}, !!rule.setting) : undefined;
        return next.handle().pipe(
          tap({
            next: (res) => this.write(req, rule, 'SUCCESS', res, diff),
            error: (e) => this.write(req, rule, 'FAILED', undefined, undefined, e),
          }),
        );
      }),
    );
  }

  // Chỉ giữ các trường có trong body mà giá trị thật sự khác (khóa bí mật chỉ ghi là đã đổi, không lưu giá trị).
  private diff(row: any, body: any, isSetting: boolean) {
    const before: any = {};
    const after: any = {};
    for (const k of Object.keys(body)) {
      if (!isSetting && !(k in row)) continue;
      if (String(row[k] ?? '') === String(body[k] ?? '')) continue;
      const hide = SECRET.includes(k);
      before[k] = hide ? '***' : row[k];
      after[k] = hide ? '***' : body[k];
    }
    return Object.keys(after).length ? { before, after } : undefined;
  }

  private write(req: any, rule: Rule, status: string, res?: any, diff?: { before: any; after: any }, err?: any) {
    const user = req.user ?? res?.user;
    const base = rule.detail?.(req, res) || null;
    const detail = err ? `${base ? `${base} · ` : ''}Lỗi: ${String(err?.response?.message ?? err?.message ?? err).slice(0, 200)}` : base;
    return this.prisma.auditLog
      .create({
        data: {
          userId: typeof user?.id === 'number' ? user.id : null,
          action: typeof rule.action === 'function' ? rule.action(req) : rule.action,
          object: rule.object,
          objectId: String(req.params?.id ?? req.params?.code ?? req.params?.activityId ?? req.body?.activityId ?? res?.id ?? '') || null,
          status,
          detail,
          before: diff?.before,
          after: diff?.after,
        },
      })
      .catch(() => {}); // ghi log lỗi không được làm hỏng request chính
  }
}
