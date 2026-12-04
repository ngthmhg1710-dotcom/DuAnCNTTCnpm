import { useNavigate } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import {
  CheckCircleOutlined,
  CheckOutlined,
  ExclamationCircleOutlined,
  BellOutlined,
  NotificationOutlined,
} from '@ant-design/icons'
import { getNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from '../../lib/api'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { Pagination } from '../../components/ui/Pagination'
import { Modal } from '../../components/ui/Modal'
import { Chip, PageHeader, StateCard } from '../../components/ui/PageParts'

// Biểu tượng và màu theo loại thông báo (mỗi thông báo còn có tiêu đề bằng chữ nên không phụ thuộc vào màu).
const KIND: Record<string, { icon: ReactNode; tone: string }> = {
  'Xác minh': { icon: <CheckCircleOutlined />, tone: 'bg-emerald-50 text-emerald-600' },
  'Bổ sung': { icon: <ExclamationCircleOutlined />, tone: 'bg-amber-50 text-amber-600' },
  'Nhắc nhở': { icon: <BellOutlined />, tone: 'bg-blue-50 text-blue-600' },
}
const PER_PAGE = 15
const FALLBACK = { icon: <NotificationOutlined />, tone: 'bg-violet-50 text-violet-600' }

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

// Nhóm theo ngày để dễ quét: cần giờ gốc từ server; chưa có thì không gom nhóm.
const dayGroup = (iso?: string) => {
  if (!iso) return ''
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86400000)
  return diffDays <= 0 ? 'Hôm nay' : diffDays === 1 ? 'Hôm qua' : 'Trước đó'
}

// Thời gian tương đối cho thông báo gần đây; cũ hơn 7 ngày thì dùng ngày giờ đầy đủ của server.
const relative = (n: NotificationItem) => {
  if (!n.createdAt) return n.time
  const sec = (Date.now() - +new Date(n.createdAt)) / 1000
  if (sec < 60) return 'Vừa xong'
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`
  if (sec < 7 * 86400) return `${Math.floor(sec / 86400)} ngày trước`
  return n.time
}

export default function StudentNotifications() {
  const navigate = useNavigate()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<NotificationItem | null>(null)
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
  const open = (n: NotificationItem) => { if (!n.read) markRead(n.id); setDetail(n) }
  const markAllRead = () => { markAllNotificationsRead().catch(() => {}); setItems(prev => prev.map(n => ({ ...n, read: true }))) }

  // Gom theo ngày trong trang hiện tại (mới nhất trước, server đã sắp xếp).
  const groups: { label: string; rows: NotificationItem[] }[] = []
  for (const n of pageRows) {
    const label = dayGroup(n.createdAt)
    const g = groups[groups.length - 1]
    if (g && g.label === label) g.rows.push(n)
    else groups.push({ label, rows: [n] })
  }

  return (
    <div className="page-container max-w-3xl">
      <PageHeader
        title="Thông báo"
        subtitle={<span aria-live="polite">{unread > 0 ? `${unread} thông báo chưa đọc` : 'Bạn đã đọc hết thông báo.'}</span>}
        action={unread > 0 ? <button onClick={markAllRead} className="btn-secondary text-sm"><CheckOutlined aria-hidden="true" /> Đánh dấu tất cả đã đọc</button> : undefined}
      />

      <div className="inline-flex items-center h-11 rounded-lg bg-slate-100 p-1 mb-4" role="tablist" aria-label="Lọc thông báo">
        {([[false, 'Tất cả', items.length], [true, 'Chưa đọc', unread]] as const).map(([val, label, n]) => (
          <button key={label} role="tab" aria-selected={onlyUnread === val} onClick={() => setOnlyUnread(val)}
            className={`h-full px-4 rounded-md text-sm font-semibold ${CLICKABLE} ${onlyUnread === val ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}>
            {label} <span className="font-medium text-slate-500">({n})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : shown.length === 0 ? (
        <div className="card"><EmptyState text={onlyUnread ? 'Không có thông báo chưa đọc.' : 'Bạn chưa có thông báo nào.'} actionLabel={onlyUnread ? 'Xem tất cả thông báo' : undefined} onAction={onlyUnread ? () => setOnlyUnread(false) : undefined} /></div>
      ) : (
        <div className="space-y-5">
          {groups.map((g, gi) => (
            <section key={`${g.label}-${gi}`} aria-label={g.label || 'Thông báo'}>
              {g.label && <h2 className="text-sm font-semibold text-slate-700 mb-2 px-1">{g.label}</h2>}
              <ul className="card divide-y divide-slate-100 overflow-hidden">
                {g.rows.map(n => {
                  const kind = KIND[n.type] ?? FALLBACK
                  return (
                    <li key={n.id} className={`flex flex-col sm:flex-row sm:items-start ${!n.read ? 'bg-blue-50/50' : ''}`}>
                      <button onClick={() => open(n)} className={`flex-1 min-w-0 px-4 sm:px-5 py-4 flex gap-4 items-start text-left hover:bg-slate-50 ${CLICKABLE}`}>
                        <span className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg shrink-0 ${kind.tone}`} aria-hidden="true">{kind.icon}</span>
                        <span className="flex-1 min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className={`text-sm ${n.read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>{n.title}</span>
                            {!n.read && <Chip tone="blue">Mới</Chip>}
                          </span>
                          <span className="block text-sm text-slate-600 mt-1 leading-relaxed max-w-[70ch] line-clamp-2">{n.message}</span>
                          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs">
                            <time className="text-slate-500" title={n.time}>{relative(n)}</time>
                            <span className="text-blue-700 font-semibold">Xem chi tiết →</span>
                          </span>
                        </span>
                      </button>
                      {!n.read && (
                        <button onClick={() => markRead(n.id)} className={`self-start sm:self-center m-3 sm:mr-4 px-3 min-h-[40px] inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-blue-700 ${CLICKABLE}`}>
                          <CheckOutlined className="text-xs" aria-hidden="true" /> Đánh dấu đã đọc
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {shown.length > PER_PAGE && <div className="card mt-4"><Pagination page={current} total={shown.length} perPage={PER_PAGE} onChange={setPage} /></div>}
      {detail && (
        <Modal title={detail.title} onClose={() => setDetail(null)} width="max-w-lg">
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line max-h-[60vh] overflow-y-auto">{detail.message}</p>
          <div className="flex items-center justify-between mt-4 text-xs text-slate-500">
            <span>{detail.time}</span>
            {detail.link && <button onClick={() => navigate(detail.link!)} className="btn-primary text-sm">Đi tới trang liên quan →</button>}
          </div>
        </Modal>
      )}
    </div>
  )
}
