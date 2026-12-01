import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { statusBadge } from '../../components/ui/Badge'
import { getSemesters, getStudentHistory, semesterOf, type HistoryItem, type Semester } from '../../lib/api'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { Chip, PageHeader, StateCard } from '../../components/ui/PageParts'

export default function StudentHistory() {
  const navigate = useNavigate()
  const [items, setItems] = useState<HistoryItem[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    getStudentHistory()
      .then(setItems)
      .catch(() => setError('Không tải được lịch sử. Vui lòng thử lại.'))
      .finally(() => setLoading(false))
    getSemesters().then(setSemesters).catch(() => {})
  }, [])

  const statuses = [...new Set(items.map(i => i.status))]
  const filtered = items.filter(h =>
    (!type || h.type === type) &&
    (!status || h.status === status) &&
    (!semesterId || semesterOf(semesters, h.date)?.id === Number(semesterId))
  )
  const earned = filtered.reduce((sum, h) => sum + (h.points ?? 0), 0)
  const hasFilter = !!(semesterId || type || status)
  const clear = () => { setSemesterId(''); setType(''); setStatus('') }

  return (
    <div className="page-container">
      <PageHeader title="Lịch sử hoạt động" subtitle="Toàn bộ lịch sử đăng ký, tham gia và khai báo của bạn." />
      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3">{error}</div>}

      <div className="card mb-5 p-4 flex flex-col sm:flex-row flex-wrap gap-3">
        <select className="select w-full sm:w-auto" aria-label="Lọc theo học kỳ" value={semesterId} onChange={e => setSemesterId(e.target.value)}>
          <option value="">Tất cả học kỳ</option>
          {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}</option>)}
        </select>
        <select className="select w-full sm:w-auto" aria-label="Lọc theo loại" value={type} onChange={e => setType(e.target.value)}>
          <option value="">Tất cả loại</option>
          <option>Tham gia</option>
          <option>Khai báo</option>
        </select>
        <select className="select w-full sm:w-auto" aria-label="Lọc theo trạng thái" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {statuses.map(s => <option key={s}>{s}</option>)}
        </select>
        {hasFilter && <button onClick={clear} className="btn-secondary text-sm">Xóa bộ lọc</button>}
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : filtered.length === 0 ? (
        <div className="card"><EmptyState text={hasFilter ? 'Không có mục nào phù hợp bộ lọc.' : 'Bạn chưa có lịch sử nào.'} actionLabel={hasFilter ? 'Xóa bộ lọc' : 'Tìm hoạt động'} onAction={hasFilter ? clear : () => navigate('/student/activities')} /></div>
      ) : (
        <section className="card overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {filtered.map((h, i) => (
              <li key={`${h.type}-${h.code ?? h.activityId}-${i}`}>
                <button
                  onClick={() => navigate(h.type === 'Khai báo' ? `/student/declarations/${h.code}` : `/student/activities/${h.activityId}`)}
                  className={`w-full px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-left hover:bg-slate-50 ${CLICKABLE}`}
                >
                  <span className="flex items-center gap-3 shrink-0 sm:w-36">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${h.type === 'Tham gia' ? 'bg-emerald-500' : 'bg-violet-500'}`} aria-hidden="true" />
                    <span className="text-sm text-slate-600 tabular-nums">{new Date(h.date).toLocaleDateString('vi-VN')}</span>
                  </span>
                  <span className="flex-1 min-w-0 text-sm font-medium text-slate-800">
                    {h.event}
                    {h.points ? <span className="ml-2 text-xs font-semibold text-emerald-700">+{h.points} điểm</span> : null}
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <Chip tone={h.type === 'Tham gia' ? 'green' : 'violet'}>{h.type}</Chip>
                    {statusBadge(h.status)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 text-sm text-slate-600">
            {filtered.length} mục · Điểm rèn luyện từ các hoạt động đã tham gia: <strong className="text-emerald-700">+{earned}</strong>
            <span className="text-slate-500"> (điểm tham khảo, mỗi mục tối đa 20 điểm theo quy chế)</span>
          </div>
        </section>
      )}
    </div>
  )
}
