import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAuditLogs, type AuditLogItem } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'

export const actionLabel: Record<string, string> = {
  LOGIN: 'Đăng nhập', CREATE: 'Tạo mới', UPDATE: 'Cập nhật', LOCK: 'Khóa tài khoản', DELETE: 'Xóa', IMPORT: 'Nhập dữ liệu',
  REGISTER: 'Đăng ký', CANCEL: 'Hủy', RECEIVE: 'Tiếp nhận', APPROVE: 'Duyệt', REJECT: 'Từ chối', REQUEST_INFO: 'Yêu cầu bổ sung',
  PUBLISH: 'Công bố', UNPUBLISH: 'Chuyển về nháp', HIDE: 'Ẩn hoạt động', UNHIDE: 'Hiện hoạt động', CLOSE: 'Đóng đăng ký', REOPEN: 'Mở lại đăng ký', RESTORE: 'Khôi phục', CHANGE_ROLE: 'Đổi vai trò',
  REVOKE_TOKEN: 'Đăng xuất', SET_CURRENT: 'Đặt học kỳ hiện tại', REMIND: 'Nhắc nhở', AUTO_REMIND: 'Nhắc tự động', SEND: 'Gửi thông báo',
  SYNC: 'Đồng bộ', PUSH: 'Hệ thống bên ngoài đẩy dữ liệu', RETRY: 'Thử lại', TEST: 'Kiểm tra kết nối',
}
export const fmtTime = (t: string) => new Date(t).toLocaleString('vi-VN')
export const formatAuditDetail = (detail: string | null, action?: string, objectId?: string | null) => {
  if (!detail) return action === 'SET_CURRENT' && objectId ? `Đặt học kỳ #${objectId} làm học kỳ hiện tại.` : 'Chưa có mô tả bổ sung'
  try {
    const data = JSON.parse(detail) as Record<string, unknown>
    const labels: Record<string, string> = {
      lowBelow: 'Ngưỡng hoạt động mức thấp',
      mediumBelow: 'Ngưỡng hoạt động mức trung bình',
      targetPoints: 'Mục tiêu điểm rèn luyện',
      manyPending: 'Số khai báo chờ xử lý để cảnh báo',
    }
    if (data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).some(key => key in labels)) {
      return `Cập nhật cấu hình cảnh báo: ${Object.entries(data)
        .map(([key, value]) => `${labels[key] ?? key}: ${String(value)}`)
        .join('; ')}`
    }
  } catch {
    // Chi tiết thông thường không phải JSON.
  }
  return detail
}

export default function AdminAuditLogs() {
  const navigate = useNavigate()
  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [total, setTotal] = useState(0)
  const [objects, setObjects] = useState<string[]>([])
  const [actions, setActions] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [f, setF] = useState({ q: '', role: '', object: '', action: '', from: '', to: '' })
  const [page, setPage] = useState(1)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF(p => ({ ...p, [k]: e.target.value })); setPage(1) }

  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => {
      getAuditLogs({ ...f, page })
        .then(r => { setLogs(r.items); setTotal(r.total); setObjects(r.objects); setActions(r.actions); setError('') })
        .catch(() => setError('Không tải được nhật ký (phiên đăng nhập hết hạn hoặc lỗi server).'))
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(t)
  }, [f, page])

  const rows = logs
  const pages = Math.max(1, Math.ceil(total / 50))

  return (
    <div className="page-container">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-800">Nhật ký hoạt động</h1>
        <p className="text-slate-500 text-sm mt-1">Nhật ký hoạt động hệ thống{!loading && ` (${rows.length} bản ghi)`}</p>
        {error && <p className="text-red-600 text-sm mt-1">{error}</p>}
      </div>

      <div className="card mb-5 p-4 flex flex-col sm:flex-row sm:items-center flex-wrap gap-3">
        <input className="input w-full sm:w-auto sm:max-w-[16rem]" placeholder="Tìm theo người dùng, chi tiết, mã đối tượng..." value={f.q} onChange={set('q')} />
        <select className="select w-full sm:w-auto" value={f.role} onChange={set('role')}>
          <option value="">Tất cả vai trò</option><option value="ADMIN">Admin</option><option value="STAFF">Cán bộ</option><option value="STUDENT">Sinh viên</option>
        </select>
        <select className="select w-full sm:w-auto" value={f.object} onChange={set('object')}>
          <option value="">Tất cả đối tượng</option>
          {objects.map(o => <option key={o}>{o}</option>)}
        </select>
        <select className="select w-full sm:w-auto" value={f.action} onChange={set('action')}>
          <option value="">Tất cả hành động</option>
          {actions.map(k => <option key={k} value={k}>{actionLabel[k] ?? k}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600">Từ
          <input type="date" className="select w-full sm:w-auto" value={f.from} max={f.to || undefined} onChange={set('from')} />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-600">Đến
          <input type="date" className="select w-full sm:w-auto" value={f.to} min={f.from || undefined} onChange={set('to')} />
        </label>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-3 py-3">Thời gian</th>
                <th className="text-left px-3 py-3">Người dùng</th>
                <th className="text-left px-3 py-3">Vai trò</th>
                <th className="text-left px-3 py-3">Hành động</th>
                <th className="text-left px-3 py-3">Đối tượng</th>
                <th className="text-left px-3 py-3">Diễn giải</th>
                <th className="text-left px-3 py-3">Mã đối tượng</th>
                <th className="text-left px-3 py-3">Kết quả</th>
                <th className="sticky right-0 bg-slate-50 px-3 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading && <tr><td colSpan={9} className="text-center py-10 text-slate-400">Đang tải...</td></tr>}
              {rows.map(log => (
                <tr key={log.id} className="table-row">
                  <td className="px-3 py-3 text-slate-600 text-xs font-mono whitespace-nowrap">{fmtTime(log.time)}</td>
                  <td className="px-3 py-3 font-medium text-slate-800">{log.user}</td>
                  <td className="px-3 py-3 text-slate-600">{log.role}</td>
                  <td className="px-3 py-3">
                    <span className={`badge border ${log.action === 'APPROVE' ? 'bg-green-50 text-green-700 border-green-200' : log.action === 'REJECT' || log.action === 'DELETE' ? 'bg-red-50 text-red-700 border-red-200' : log.action === 'CREATE' || log.action === 'IMPORT' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{actionLabel[log.action] ?? log.action}</span>
                  </td>
                  <td className="px-3 py-3 text-slate-600">{log.object}</td>
                  <td className="px-3 py-3 text-slate-600 whitespace-normal break-words max-w-sm">{formatAuditDetail(log.detail, log.action, log.objectId)}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-500">{log.objectId ?? '—'}</td>
                  <td className="px-3 py-3">{statusBadge(log.status)}</td>
                  <td className="sticky right-0 bg-white px-3 py-3">
                    <button onClick={() => navigate(`/admin/audit-logs/${log.id}`)} className="btn-secondary text-xs py-1">Xem</button>
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && <tr><td colSpan={9} className="text-center py-10 text-slate-500">Chưa có dữ liệu</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 mt-4 text-sm">
          <button className="btn-secondary text-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Trước</button>
          <span className="text-slate-500">Trang {page}/{pages}</span>
          <button className="btn-secondary text-xs" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau →</button>
        </div>
      )}
    </div>
  )
}
