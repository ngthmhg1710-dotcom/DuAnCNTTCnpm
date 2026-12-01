import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircleOutlined, FileTextOutlined, HistoryOutlined, TrophyOutlined } from '@ant-design/icons'
import { statusBadge } from '../../components/ui/Badge'
import { Pagination } from '../../components/ui/Pagination'
import { getSemesters, getStudentHistory, semesterOf, type HistoryItem, type Semester } from '../../lib/api'
import { CLICKABLE, EmptyState, StatCard } from '../../components/ui/DashboardParts'
import { PageHeader, StateCard } from '../../components/ui/PageParts'

const PER_PAGE = 15
const monthKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const monthLabel = (key: string) => `Tháng ${Number(key.slice(5))}/${key.slice(0, 4)}`

export default function StudentHistory() {
  const navigate = useNavigate()
  const [items, setItems] = useState<HistoryItem[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [month, setMonth] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    getStudentHistory()
      .then(setItems)
      .catch(() => setError('Không tải được lịch sử. Vui lòng thử lại.'))
      .finally(() => setLoading(false))
    getSemesters().then(setSemesters).catch(() => {})
  }, [])

  // Đổi bộ lọc thì về trang 1.
  useEffect(() => { setPage(1) }, [semesterId, type, status, month])

  const statuses = [...new Set(items.map(i => i.status))]
  // Các tháng có dữ liệu (theo học kỳ đang chọn), mới nhất trước; đổi học kỳ mà tháng đang chọn không còn thì bỏ lọc tháng.
  const monthOptions = [...new Set(items.filter(h => !semesterId || semesterOf(semesters, h.date)?.id === Number(semesterId)).map(h => monthKey(h.date)))].sort().reverse()
  useEffect(() => { if (month && !monthOptions.includes(month)) setMonth('') }, [semesterId, items, semesters])
  const countOf = (t: string) => items.filter(h => h.type === t).length
  const filtered = items.filter(h =>
    (!type || h.type === type) &&
    (!status || h.status === status) &&
    (!month || monthKey(h.date) === month) &&
    (!semesterId || semesterOf(semesters, h.date)?.id === Number(semesterId))
  )
  const earned = filtered.reduce((sum, h) => sum + (h.points ?? 0), 0)
  const attended = filtered.filter(h => h.type === 'Tham gia' && h.status === 'Đã tham gia').length
  const declared = filtered.filter(h => h.type === 'Khai báo').length
  const hasFilter = !!(semesterId || type || status || month)
  const clear = () => { setSemesterId(''); setType(''); setStatus(''); setMonth('') }

  // Phân trang theo số mục, sau đó gom theo tháng (mới nhất trước; dữ liệu từ server đã sắp mới nhất trước).
  // Tổng số mục của mỗi tháng tính trên toàn bộ kết quả lọc, để tiêu đề tháng không bị sai khi một tháng bị chia sang hai trang.
  const monthTotals = new Map<string, number>()
  for (const h of filtered) monthTotals.set(monthKey(h.date), (monthTotals.get(monthKey(h.date)) ?? 0) + 1)
  const pageItems = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const groups: { key: string; rows: HistoryItem[] }[] = []
  for (const h of pageItems) {
    const key = monthKey(h.date)
    const g = groups[groups.length - 1]
    if (g && g.key === key) g.rows.push(h)
    else groups.push({ key, rows: [h] })
  }

  return (
    <div className="page-container max-w-5xl">
      <PageHeader title="Lịch sử hoạt động" subtitle="Toàn bộ lịch sử đăng ký, tham gia và khai báo của bạn." />
      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Tóm tắt */}
      <section aria-label="Tóm tắt" className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard icon={<HistoryOutlined />} tone="bg-blue-50 text-blue-600" label="Tổng số mục" value={loading ? '…' : filtered.length} hint={hasFilter ? 'Theo bộ lọc' : 'Tất cả'} />
        <StatCard icon={<CheckCircleOutlined />} tone="bg-emerald-50 text-emerald-600" label="Đã tham gia" value={loading ? '…' : attended} hint="Đã được điểm danh" />
        <StatCard icon={<FileTextOutlined />} tone="bg-violet-50 text-violet-600" label="Khai báo" value={loading ? '…' : declared} hint="Đã gửi hoặc đang nháp" />
        <StatCard icon={<TrophyOutlined />} tone="bg-amber-50 text-amber-600" label="Điểm tham khảo" value={loading ? '…' : `+${earned}`} hint="Mỗi mục tối đa 20 điểm" />
      </section>

      <div className="card mb-5 p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        {/* Nhóm 1: lọc nhanh theo loại */}
        <div className="inline-flex items-center h-11 self-start rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Lọc theo loại">
          {([['', 'Tất cả', items.length], ['Tham gia', 'Tham gia', countOf('Tham gia')], ['Khai báo', 'Khai báo', countOf('Khai báo')]] as const).map(([val, label, n]) => (
            <button key={label} role="tab" aria-selected={type === val} onClick={() => setType(val)}
              className={`h-full px-4 rounded-md text-sm font-semibold ${CLICKABLE} ${type === val ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}>
              {label} <span className="font-medium text-slate-500">({n})</span>
            </button>
          ))}
        </div>

        {/* Nhóm 2: các bộ lọc chi tiết, căn phải */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 lg:ml-auto">
          <select className="select w-full sm:w-auto" aria-label="Lọc theo học kỳ" value={semesterId} onChange={e => setSemesterId(e.target.value)}>
            <option value="">Tất cả học kỳ</option>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}</option>)}
          </select>
          <select className="select w-full sm:w-auto" aria-label="Lọc theo tháng" value={month} onChange={e => setMonth(e.target.value)}>
            <option value="">Tất cả tháng</option>
            {monthOptions.map(k => <option key={k} value={k}>{monthLabel(k)}</option>)}
          </select>
          <select className="select w-full sm:w-auto" aria-label="Lọc theo trạng thái" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {statuses.map(s => <option key={s}>{s}</option>)}
          </select>
          {hasFilter && <button onClick={clear} className="btn-secondary text-sm">Xóa bộ lọc</button>}
        </div>
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : filtered.length === 0 ? (
        <div className="card"><EmptyState text={hasFilter ? 'Không có mục nào phù hợp bộ lọc.' : 'Bạn chưa có lịch sử nào.'} actionLabel={hasFilter ? 'Xóa bộ lọc' : 'Tìm hoạt động'} onAction={hasFilter ? clear : () => navigate('/student/activities')} /></div>
      ) : (
        <div className="space-y-6">
          {groups.map(g => (
            <section key={g.key} aria-label={monthLabel(g.key)}>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2 px-1">
                {monthLabel(g.key)}
                <span className="text-xs font-medium text-slate-500">· {monthTotals.get(g.key)} mục</span>
              </h2>
              <ul className="card divide-y divide-slate-100 overflow-hidden">
                {g.rows.map((h, i) => {
                  const isPart = h.type === 'Tham gia'
                  const d = new Date(h.date)
                  return (
                    <li key={`${h.type}-${h.code ?? h.activityId}-${i}`}>
                      <button
                        onClick={() => navigate(isPart ? `/student/activities/${h.activityId}` : `/student/declarations/${h.code}`)}
                        className={`w-full px-4 sm:px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-2 text-left hover:bg-slate-50 ${CLICKABLE}`}
                      >
                        <span className="w-12 shrink-0 text-center leading-tight" aria-label={d.toLocaleDateString('vi-VN')}>
                          <span className="block text-xl font-bold text-slate-800">{d.getDate()}</span>
                          <span className="block text-xs font-semibold uppercase text-slate-500">Thg {d.getMonth() + 1}</span>
                        </span>
                        <span className={`hidden sm:flex w-10 h-10 rounded-lg items-center justify-center text-base shrink-0 ${isPart ? 'bg-emerald-50 text-emerald-600' : 'bg-violet-50 text-violet-600'}`} aria-hidden="true">
                          {isPart ? <CheckCircleOutlined /> : <FileTextOutlined />}
                        </span>
                        <span className="flex-1 basis-0 min-w-[10rem]">
                          <span className="block text-sm font-semibold text-slate-800 line-clamp-2 break-words" title={h.event}>{h.event}</span>
                          <span className="block text-xs text-slate-500 mt-0.5">
                            {isPart ? 'Hoạt động' : `Khai báo${h.code ? ` · ${h.code}` : ''}`}
                            {h.points ? <span className="ml-2 font-semibold text-emerald-700">+{h.points} điểm</span> : null}
                          </span>
                        </span>
                        <span className="shrink-0 ml-16 sm:ml-0">{statusBadge(h.status)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {filtered.length > PER_PAGE && <div className="card"><Pagination page={page} total={filtered.length} perPage={PER_PAGE} onChange={setPage} /></div>}
          <p className="text-xs text-slate-500 px-1">Điểm rèn luyện chỉ mang tính tham khảo, mỗi mục lớn tối đa 20 điểm theo quy chế. Điểm chính thức do Khoa/Trường công bố.</p>
        </div>
      )}
    </div>
  )
}
