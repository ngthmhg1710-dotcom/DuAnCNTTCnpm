import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getActivities, getSemesters, semesterOf, type Activity, type Semester } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { Pagination } from '../../components/ui/Pagination'
import { DRL_SECTIONS, drlPointsLabel } from '../../data/drl'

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

  const filtered = activities.filter(a =>
    a.title.toLowerCase().includes(search.toLowerCase()) &&
    (!filterType || a.category === filterType) &&
    (!filterStatus || a.status === filterStatus) &&
    (!semesterId || semesterOf(semesters, a.startAt)?.id === Number(semesterId)) &&
    (!from || a.startAt.slice(0, 10) >= from) &&
    (!to || a.startAt.slice(0, 10) <= to)
  )

  return (
    <div className="page-container">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-800">Danh sách hoạt động</h1>
        <p className="text-slate-500 text-sm mt-1">{filtered.length} hoạt động</p>
      </div>

      {/* Filters */}
      <div className="card mb-5 p-4 flex flex-col sm:flex-row flex-wrap gap-3">
        <input className="input w-full sm:w-auto sm:max-w-xs" placeholder="Tìm kiếm hoạt động..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="select w-full sm:w-auto" value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="">Tất cả mục điểm</option>
          {DRL_SECTIONS.map(s => <option key={s.name} value={s.name}>{s.article}. {s.name}</option>)}
        </select>
        <select className="select w-full sm:w-auto" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {['Đang mở', 'Đóng đăng ký', 'Đã kết thúc', 'Đã hủy'].map(s => <option key={s}>{s}</option>)}
        </select>
        <div className="flex flex-wrap items-center gap-3 w-full">
          <select className="select w-full sm:w-auto" aria-label="Lọc theo học kỳ" value={semesterId} onChange={e => { setSemesterId(e.target.value); setPage(1) }}>
            <option value="">Tất cả học kỳ</option>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}</option>)}
          </select>
          <label className="flex items-center gap-2 text-xs text-slate-500">Từ
            <input type="date" className="input !w-auto" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-500">đến
            <input type="date" className="input !w-auto" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
          </label>
          {(search || filterType || filterStatus || semesterId || from || to) && (
            <button onClick={() => { setSearch(''); setFilterType(''); setFilterStatus(''); setSemesterId(''); setFrom(''); setTo('') }} className="btn-secondary text-xs">Xóa bộ lọc</button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-slate-400 text-sm">Đang tải...</div>
      ) : (
        <>
          {/* Card Grid View with Illustration Banner Images */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-5">
            {filtered.length === 0 ? (
              <div className="col-span-full card p-8 text-center text-slate-400 text-sm">Chưa có hoạt động nào</div>
            ) : (
              filtered.map(a => (
                <div key={a.id} className="card overflow-hidden flex flex-col hover:shadow-md transition-shadow group">
                  {/* Banner Image / Fallback Header */}
                  {a.imageUrl ? (
                    <div className="relative h-40 overflow-hidden bg-slate-100 shrink-0">
                      <img
                        src={a.imageUrl}
                        alt={a.title}
                        className="w-full h-full object-cover group-transition-transform duration-300"
                      />
                      <div className="absolute top-3 right-3">{statusBadge(a.status)}</div>
                      <div className="absolute bottom-3 left-3">
                        <span className="badge bg-slate-900/80 text-white border-0 text-xs font-medium px-2.5 py-1">
                          {a.category}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative h-28 bg-blue-600 p-4 flex flex-col justify-between shrink-0">
                      <div className="flex justify-between items-start">
                        <span className="badge bg-white/20 text-white border-0 text-xs font-semibold">
                          {a.category}
                        </span>
                        {statusBadge(a.status)}
                      </div>
                    </div>
                  )}

                  {/* Card Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="font-bold text-slate-800 text-base leading-snug line-clamp-2 group-hover:text-blue-600 transition-colors">
                        {a.title}
                      </h3>
                      {a.unit && (
                        <p className="text-xs text-slate-500 font-medium mt-1">{a.unit}</p>
                      )}
                    </div>

                    {(() => {
                      const drl = drlPointsLabel(a.points, a.category, a.ruleCode)
                      return drl ? (
                        <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2 text-xs">
                          <span className="font-bold text-emerald-700">{drl.points}</span>
                          <span className="text-emerald-700"> rèn luyện · cộng vào </span>
                          <span className="font-medium text-emerald-800">{drl.section}</span>
                        </div>
                      ) : (
                        <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-500">Chưa gắn điểm rèn luyện</div>
                      )
                    })()}

                    <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Thời gian:</span>
                        <span className="font-medium text-slate-700 text-right">
                          {fmtTime(a.startAt)}{a.endAt ? ` → ${fmtTime(a.endAt)}` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Địa điểm:</span>
                        <span className="font-medium text-slate-700 truncate max-w-[140px]">{a.location ?? 'Chưa xác định'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Số lượng:</span>
                        <span className="font-medium text-slate-700">{a.registered}/{a.capacity ?? '—'} người</span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button onClick={() => navigate(`/student/activities/${a.id}`)} className="btn-secondary text-xs w-full justify-center py-2 font-semibold">
                        Xem chi tiết & Đăng ký
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <Pagination page={page} total={filtered.length} perPage={10} onChange={setPage} />
        </>
      )}
    </div>
  )
}
