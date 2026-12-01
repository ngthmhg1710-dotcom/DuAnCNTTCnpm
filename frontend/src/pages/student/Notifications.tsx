import { useNavigate } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  BellOutlined,
  NotificationOutlined,
} from '@ant-design/icons'
import { getNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from '../../lib/api'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { Pagination } from '../../components/ui/Pagination'
import { PageHeader, StateCard } from '../../components/ui/PageParts'

// Biểu tượng và màu theo loại thông báo (mỗi thông báo còn có tiêu đề bằng chữ nên không phụ thuộc vào màu).
const KIND: Record<string, { icon: ReactNode; tone: string }> = {
  'Xác minh': { icon: <CheckCircleOutlined />, tone: 'bg-emerald-50 text-emerald-600' },
  'Bổ sung': { icon: <ExclamationCircleOutlined />, tone: 'bg-amber-50 text-amber-600' },
  'Nhắc nhở': { icon: <BellOutlined />, tone: 'bg-blue-50 text-blue-600' },
}
const PER_PAGE = 15
const FALLBACK = { icon: <NotificationOutlined />, tone: 'bg-violet-50 text-violet-600' }

export default function StudentNotifications() {
  const navigate = useNavigate()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [page, setPage] = useState(1)
  useEffect(() => { getNotifications().then(setItems).catch(() => {}).finally(() => setLoading(false)) }, [])
  const unread = items.filter(n => !n.read).length
  const shown = onlyUnread ? items.filter(n => !n.read) : items
  // Đổi tab thì về trang 1; nếu đánh dấu đã đọc làm trang hiện tại hết mục thì lùi về trang cuối còn dữ liệu.
  useEffect(() => { setPage(1) }, [onlyUnread])
  const lastPage = Math.max(1, Math.ceil(shown.length / PER_PAGE))
  const current = Math.min(page, lastPage)
  const pageRows = shown.slice((current - 1) * PER_PAGE, current * PER_PAGE)

  const markRead = (id: number) => { markNotificationRead(id).catch(() => {}); setItems(prev => prev.map(n => n.id === id ? { ...n, read: true } : n)) }
  // Bấm vào thông báo: đánh dấu đã đọc và chuyển tới trang liên quan (nếu có).
  const open = (n: NotificationItem) => { if (!n.read) markRead(n.id); if (n.link) navigate(n.link) }
  const markAllRead = () => { markAllNotificationsRead().catch(() => {}); setItems(prev => prev.map(n => ({ ...n, read: true }))) }

  return (
    <div className="page-container max-w-3xl">
      <PageHeader
        title="Thông báo"
        subtitle={unread > 0 ? `${unread} thông báo chưa đọc` : 'Bạn đã đọc hết thông báo.'}
        action={unread > 0 ? <button onClick={markAllRead} className="btn-secondary text-sm">Đánh dấu tất cả đã đọc</button> : undefined}
      />

      <div className="inline-flex rounded-lg bg-slate-100 p-1 mb-4" role="tablist" aria-label="Lọc thông báo">
        {([[false, 'Tất cả'], [true, 'Chưa đọc']] as const).map(([val, label]) => (
          <button key={label} role="tab" aria-selected={onlyUnread === val} onClick={() => setOnlyUnread(val)}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold ${CLICKABLE} ${onlyUnread === val ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : shown.length === 0 ? (
        <div className="card"><EmptyState text={onlyUnread ? 'Không có thông báo chưa đọc.' : 'Chưa có thông báo nào.'} /></div>
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {pageRows.map(n => {
            const kind = KIND[n.type] ?? FALLBACK
            return (
              <li key={n.id} className={`relative ${!n.read ? 'bg-blue-50/40' : ''}`}>
                <button onClick={() => open(n)} className={`w-full px-5 ${n.read ? 'py-4' : 'pt-4 pb-9'} flex gap-4 items-start text-left hover:bg-slate-50 ${CLICKABLE}`}>
                  <span className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg shrink-0 ${kind.tone}`} aria-hidden="true">{kind.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-start justify-between gap-2">
                      <span className={`text-sm ${n.read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>{n.title}</span>
                      {!n.read && <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0 mt-1" aria-label="Chưa đọc" />}
                    </span>
                    <span className="block text-sm text-slate-600 mt-1 leading-relaxed">{n.message}</span>
                    <span className="flex items-center gap-4 mt-2 text-xs">
                      <span className="text-slate-500">{n.time}</span>
                      {n.link && <span className="text-blue-700 font-semibold">Xem chi tiết →</span>}
                    </span>
                  </span>
                </button>
                {!n.read && (
                  <button onClick={() => markRead(n.id)} className={`absolute right-5 bottom-3 text-xs text-slate-600 hover:text-blue-700 hover:underline rounded ${CLICKABLE}`}>Đánh dấu đã đọc</button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {shown.length > PER_PAGE && <div className="card mt-4"><Pagination page={current} total={shown.length} perPage={PER_PAGE} onChange={setPage} /></div>}
    </div>
  )
}
