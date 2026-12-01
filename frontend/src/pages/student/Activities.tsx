import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarOutlined, EnvironmentOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons'
import { getActivities, getSemesters, semesterOf, type Activity, type Semester } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { Pagination } from '../../components/ui/Pagination'
import { DRL_SECTIONS, drlPointsLabel } from '../../data/drl'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { PageHeader, StateCard } from '../../components/ui/PageParts'

const PER_PAGE = 9
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

export default function StudentActivities() {
  const navigate = useNavigate()
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [page, setPage] = useState(1)
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [semesterId, setSemesterId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  useEffect(() => {
    getSemesters().then(list => {
      setSemesters(list)
      setSemesterId(String((list.find(s => s.isCurrent) ?? list[0])?.id ?? '')) // mặc định học kỳ hiện tại
    }).catch(() => {})
    setLoading(true)
    getActivities()
      .then(data => setActivities(data || []))
      .catch(() => setActivities([]))
      .finally(() => setLoading(false))
  }, [])

  // Đổi bộ lọc thì về trang 1.
  useEffect(() => { setPage(1) }, [search, filterType, filterStatus, semesterId, from, to])

  const filtered = activities.filter(a =>
    a.title.toLowerCase().includes(search.toLowerCase()) &&
    (!filterType || a.category === filterType) &&
    (!filterStatus || a.status === filterStatus) &&
    (!semesterId || semesterOf(semesters, a.startAt)?.id === Number(semesterId)) &&
    (!from || a.startAt.slice(0, 10) >= from) &&
    (!to || a.startAt.slice(0, 10) <= to)
  )
  const shown = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const hasFilter = !!(search || filterType || filterStatus || semesterId || from || to)
  const clearFilters = () => { setSearch(''); setFilterType(''); setFilterStatus(''); setSemesterId(''); setFrom(''); setTo('') }

  return (
    <div className="page-container">
      <PageHeader title="Danh sách hoạt động" subtitle={`${filtered.length} hoạt động${hasFilter ? ' phù hợp bộ lọc' : ''}`} />

      {/* Bộ lọc */}
      <div className="card mb-5 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <label className="relative flex-1">
            <span className="sr-only">Tìm hoạt động</span>
            <SearchOutlined className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input className="input w-full !pl-9" placeholder="Tìm kiếm hoạt động..." value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          <select className="select w-full lg:w-56" aria-label="Lọc theo mục điểm" value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="">Tất cả mục điểm</option>
            {DRL_SECTIONS.map(s => <option key={s.name} value={s.name}>{s.article}. {s.name}</option>)}
          </select>
          <select className="select w-full lg:w-48" aria-label="Lọc theo trạng thái" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {['Đang mở', 'Đóng đăng ký', 'Đã kết thúc', 'Đã hủy'].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select className="select w-full sm:w-auto" aria-label="Lọc theo học kỳ" value={semesterId} onChange={e => setSemesterId(e.target.value)}>
            <option value="">Tất cả học kỳ</option>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-600">Từ ngày
            <input type="date" className="input !w-auto" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">đến
            <input type="date" className="input !w-auto" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
          </label>
          {hasFilter && <button onClick={clearFilters} className="btn-secondary text-sm">Xóa bộ lọc</button>}
        </div>
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : filtered.length === 0 ? (
        <div className="card"><EmptyState text={hasFilter ? 'Không có hoạt động nào phù hợp bộ lọc.' : 'Chưa có hoạt động nào.'} actionLabel={hasFilter ? 'Xóa bộ lọc' : undefined} onAction={hasFilter ? clearFilters : undefined} /></div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-4">
            {shown.map(a => {
              const drl = drlPointsLabel(a.points, a.category, a.ruleCode)
              return (
                <article key={a.id} className="card overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                  {/* Ảnh bìa hoặc dải màu thay thế */}
                  <div className={`relative shrink-0 ${a.imageUrl ? 'h-40 bg-slate-100' : 'h-24 bg-gradient-to-br from-blue-700 to-blue-500'}`}>
                    {a.imageUrl && <img src={a.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-900/80 text-white">{a.category}</span>
                      <span className="bg-white/95 rounded-full">{statusBadge(a.status)}</span>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div>
                      <h3 className="text-base font-bold leading-snug line-clamp-2">
                        <button onClick={() => navigate(`/student/activities/${a.id}`)} className={`text-left text-slate-800 hover:text-blue-700 ${CLICKABLE}`}>{a.title}</button>
                      </h3>
                      {a.unit && <p className="text-xs text-slate-500 mt-1">{a.unit}</p>}
                    </div>

                    {drl ? (
                      <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2 text-xs text-emerald-800">
                        <span className="font-bold">{drl.points}</span> rèn luyện · cộng vào <span className="font-semibold">{drl.section}</span>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-600">Chưa gắn điểm rèn luyện</div>
                    )}

                    <ul className="space-y-1.5 text-xs text-slate-600 pt-3 border-t border-slate-100 mt-auto">
                      <li className="flex gap-2"><CalendarOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span>{fmtTime(a.startAt)}{a.endAt ? ` → ${fmtTime(a.endAt)}` : ''}</span></li>
                      <li className="flex gap-2"><EnvironmentOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span className="truncate">{a.location ?? 'Chưa xác định'}</span></li>
                      <li className="flex gap-2"><TeamOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span>{a.registered}/{a.capacity ?? '—'} người</span></li>
                    </ul>

                    <button onClick={() => navigate(`/student/activities/${a.id}`)} className="btn-secondary text-sm w-full justify-center font-semibold">
                      Xem chi tiết & Đăng ký
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
          {filtered.length > PER_PAGE && <div className="card"><Pagination page={page} total={filtered.length} perPage={PER_PAGE} onChange={setPage} /></div>}
        </>
      )}
    </div>
  )
}
