import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getAuditLog, type AuditLogItem } from '../../lib/api'
import { actionLabel, fmtTime, formatAuditDetail } from './AuditLogs'
import { BackLink } from '../../components/ui/PageParts'

const fieldLabel: Record<string, string> = {
  title: 'Tên hoạt động', startAt: 'Bắt đầu', endAt: 'Kết thúc', location: 'Địa điểm', description: 'Mô tả',
  status: 'Trạng thái', capacity: 'Sức chứa', maxParticipants: 'Số lượng tối đa', points: 'Điểm rèn luyện', role: 'Vai trò',
  registrationDeadline: 'Hạn đăng ký', fullName: 'Họ tên', email: 'Email', username: 'Tên đăng nhập',
  published: 'Trạng thái công bố', hidden: 'Hiển thị với sinh viên', closed: 'Đăng ký hoạt động',
  cancelled: 'Trạng thái hoạt động', registrable: 'Cho phép đăng ký', online: 'Hình thức trực tuyến',
  targetClasses: 'Lớp áp dụng', targetCohorts: 'Khóa áp dụng', ruleCode: 'Mã tiêu chí', unit: 'Đơn vị tổ chức',
  category: 'Danh mục', startDate: 'Ngày bắt đầu', endDate: 'Ngày kết thúc', isCurrent: 'Học kỳ hiện tại',
  name: 'Tên', year: 'Năm học', requirement: 'Số lần yêu cầu', group: 'Nhóm tiêu chí', semesterId: 'Mã học kỳ',
  remindBeforeHours: 'Nhắc trước (giờ)', remindEmail: 'Gửi nhắc qua email', remindMessage: 'Nội dung nhắc',
  lowBelow: 'Ngưỡng hoạt động mức thấp', mediumBelow: 'Ngưỡng hoạt động mức trung bình',
  targetPoints: 'Mục tiêu điểm rèn luyện', manyPending: 'Ngưỡng khai báo chờ xử lý',
  auto: 'Tự động nhắc nhở', apiKey: 'Khóa API',
}
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/
const statusLabel: Record<string, string> = {
  ACTIVE: 'Đang hoạt động', INACTIVE: 'Đã khóa', REGISTERED: 'Đã đăng ký', ATTENDED: 'Đã tham gia',
  ABSENT: 'Vắng mặt', CANCELLED: 'Đã hủy', DRAFT: 'Bản nháp', SUBMITTED: 'Đã gửi',
  PROCESSING: 'Đang xử lý', VERIFIED: 'Đã xác minh', NEEDS_MORE_INFO: 'Cần bổ sung thông tin',
  REJECTED: 'Đã từ chối', ADMIN: 'Quản trị viên', STAFF: 'Cán bộ', STUDENT: 'Sinh viên',
}
const booleanLabel = (field: string, value: boolean) => {
  const labels: Record<string, [string, string]> = {
    published: ['Đang công bố', 'Đang ở bản nháp'],
    hidden: ['Đang ẩn', 'Đang hiển thị'],
    closed: ['Đã đóng đăng ký', 'Đang mở đăng ký'],
    cancelled: ['Đã hủy', 'Đang diễn ra'],
    registrable: ['Cho phép đăng ký', 'Không cho đăng ký'],
    online: ['Trực tuyến', 'Trực tiếp'],
    isCurrent: ['Đang áp dụng', 'Không áp dụng'],
    remindEmail: ['Có', 'Không'],
    auto: ['Đã bật', 'Đã tắt'],
    email: ['Có', 'Không'],
  }
  return labels[field]?.[value ? 0 : 1] ?? (value ? 'Có' : 'Không')
}
const fmtVal = (value: unknown, field: string) => {
  if (value == null || value === '') return '—'
  if (typeof value === 'boolean') return booleanLabel(field, value)
  if (typeof value === 'string' && ISO.test(value)) return fmtTime(value)
  if (typeof value === 'string') return statusLabel[value] ?? value
  if (Array.isArray(value)) {
    if (!value.length && field === 'targetClasses') return 'Tất cả các lớp'
    if (!value.length && field === 'targetCohorts') return 'Tất cả các khóa'
    return value.join(', ')
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

export default function AdminAuditDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [log, setLog] = useState<AuditLogItem | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getAuditLog(Number(id)).then(setLog).catch(() => {}).finally(() => setLoading(false))
  }, [id])

  return (
    <div className="page-container max-w-3xl">
      <BackLink />
      <h1 className="text-xl font-bold text-slate-800 mb-5">Chi tiết nhật ký hoạt động #{id}</h1>

      {loading && <p className="text-slate-400">Đang tải...</p>}
      {!loading && !log && <p className="text-slate-500">Không tìm thấy bản ghi.</p>}
      {log && (
        <div className="card p-5">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            {[
              ['Người thực hiện', log.user],
              ['Vai trò', log.role],
              ['Hành động', actionLabel[log.action] ?? log.action],
              ['Đối tượng', log.object],
              ['Mã đối tượng', log.objectId ?? '—'],
              ['Thời gian', fmtTime(log.time)],
              ['Kết quả', log.status],
              ['Chi tiết', formatAuditDetail(log.detail, log.action, log.objectId)],
            ].map(([k, v]) => (
              <div key={k}><dt className="text-slate-500 text-xs">{k}</dt><dd className="text-slate-800 font-medium mt-0.5">{v}</dd></div>
            ))}
          </dl>
          {log.after && (
            <table className="mt-5 w-full text-sm">
              <thead><tr className="text-left text-slate-500 text-xs">
                <th className="py-2 pr-3 font-medium">Trường</th><th className="py-2 pr-3 font-medium">Trước khi đổi</th><th className="py-2 font-medium">Sau khi đổi</th>
              </tr></thead>
              <tbody>
                {Object.keys({ ...(log.before as object), ...(log.after as object) }).map(k => {
                  const b = (log.before as Record<string, unknown> | null)?.[k]
                  const a = (log.after as Record<string, unknown>)[k]
                  if (JSON.stringify(a) === JSON.stringify(b)) return null
                  return (
                    <tr key={k} className="border-t border-slate-100 align-top">
                      <td className="py-2 pr-3 text-slate-500">{fieldLabel[k] ?? k}</td>
                      <td className="py-2 pr-3 text-red-700">{fmtVal(b, k)}</td>
                      <td className="py-2 text-green-700 font-medium">{fmtVal(a, k)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
