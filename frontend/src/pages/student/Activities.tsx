import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppstoreOutlined, CalendarOutlined, CheckCircleOutlined, EnvironmentOutlined, SearchOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { getActivities, getSemesters, getStudentRegistrations, semesterOf, type Activity, type Semester } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { Pagination } from '../../components/ui/Pagination'
import { DRL_SECTIONS, drlPointsLabel } from '../../data/drl'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { Chip, PageHeader } from '../../components/ui/PageParts'
import { has } from '../../lib/text'

const PER_PAGE = 9
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

// Giai đoạn theo thời gian thật: 0 đang diễn ra, 1 sắp diễn ra, 2 đã kết thúc/hủy. Không có giờ kết thúc thì tính hết ngày bắt đầu.
const phase = (a: Activity) => {
  if (a.status === 'Đã hủy') return 2
  if (!a.location && !a.endAt) return 0 // online không có hạn: luôn hiển thị trong nhóm đang diễn ra
  const now = Date.now()
  const start = new Date(a.startAt)
  const end = a.endAt ? +new Date(a.endAt) : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1).getTime()
  return now >= end ? 2 : now >= +start ? 0 : 1
}

// Khung xương giữ nguyên kích thước thẻ thật nên trang không bị nhảy khi dữ liệu về.
function SkeletonCard() {
  return (
    <div className="card overflow-hidden" aria-hidden="true">
      <div className="h-24 bg-slate-200 animate-pulse motion-reduce:animate-none" />
      <div className="p-4 space-y-3">
        <div className="h-5 w-4/5 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-2/5 rounded bg-slate-100 animate-pulse motion-reduce:animate-none" />
        <div className="h-10 rounded-lg bg-slate-100 animate-pulse motion-reduce:animate-none" />
        <div className="h-16 rounded bg-slate-100 animate-pulse motion-reduce:animate-none" />
        <div className="h-11 rounded-lg bg-slate-200 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  )
}

export default function StudentActivities() {
  const navigate = useNavigate()
  const [activities, setActivities] = useState<Activity[]>([])
  const [mine, setMine] = useState<Map<number, string>>(new Map()) // activityId -> trạng thái của tôi
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterMode, setFilterMode] = useState('') // '', 'online', 'offline'
  const [page, setPage] = useState(1)
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [semesterId, setSemesterId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [showDates, setShowDates] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  useEffect(() => {
    getSemesters().then(list => {
      setSemesters(list)
      setSemesterId(String((list.find(s => s.isCurrent) ?? list[0])?.id ?? '')) // mặc định học kỳ hiện tại
    }).catch(() => {})
    // Để đánh dấu hoạt động bạn đã đăng ký ngay trên thẻ.
    getStudentRegistrations()
      .then(rows => setMine(new Map(rows.filter(r => !r.cancelled).map(r => [r.activityId, r.status]))))
      .catch(() => {})
    setLoading(true)
    getActivities()
      .then(data => setActivities(data || []))
      .catch(() => setActivities([]))
      .finally(() => setLoading(false))
  }, [])

  // Đổi bộ lọc thì về trang 1.
  useEffect(() => { setPage(1) }, [search, filterType, filterStatus, filterMode, semesterId, from, to])

  const filtered = activities
    .filter(a =>
      has(a.title, search) &&
      (!filterType || a.category === filterType) &&
      (!filterStatus || (filterStatus === 'MINE' ? mine.has(a.id) : a.status === filterStatus)) &&
      (!filterMode || !!a.online === (filterMode === 'online')) &&
      (!semesterId || semesterOf(semesters, a.startAt)?.id === Number(semesterId)) &&
      (!from || a.startAt.slice(0, 10) >= from) &&
      (!to || a.startAt.slice(0, 10) <= to)
    )
    // Đang diễn ra và sắp diễn ra (gần nhất trước) lên đầu, đã kết thúc (mới nhất trước) xuống cuối.
    .sort((x, y) => phase(x) - phase(y) || (phase(x) === 2 ? +new Date(y.startAt) - +new Date(x.startAt) : +new Date(x.startAt) - +new Date(y.startAt)))
  const shown = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const hasFilter = !!(search || filterType || filterStatus || filterMode || semesterId || from || to)
  const clearFilters = () => { setSearch(''); setFilterType(''); setFilterStatus(''); setFilterMode(''); setSemesterId(''); setFrom(''); setTo('') }

  return (
    <div className="page-container">
      <PageHeader title="Danh sách hoạt động" subtitle={loading ? 'Đang tải danh sách...' : `${filtered.length} hoạt động${hasFilter ? ' phù hợp bộ lọc' : ''}`} />

      {/* Lọc nhanh theo trạng thái */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-3" role="tablist" aria-label="Trạng thái hoạt động">
        {([['', 'Tất cả', activities.length], ['Đang mở', 'Đang mở', activities.filter(a => a.status === 'Đang mở').length], ['MINE', 'Của tôi', activities.filter(a => mine.has(a.id)).length], ['Đã kết thúc', 'Đã kết thúc', activities.filter(a => a.status === 'Đã kết thúc').length]] as const).map(([v, label, n]) => (
          <button key={label} type="button" role="tab" aria-selected={filterStatus === v} onClick={() => setFilterStatus(v)}
            className={`shrink-0 min-h-[40px] rounded-full px-4 text-sm font-medium flex items-center gap-2 transition-colors ${CLICKABLE} ${filterStatus === v ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            {label}<span className={`text-xs px-1.5 py-0.5 rounded-full ${filterStatus === v ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>{n}</span>
          </button>
        ))}
        <div className="ml-auto shrink-0 flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80" role="group" aria-label="Kiểu hiển thị">
          {([['grid', 'Dạng thẻ', <AppstoreOutlined />], ['list', 'Danh sách', <UnorderedListOutlined />]] as const).map(([v, label, icon]) => (
            <button key={v} type="button" aria-pressed={viewMode === v} onClick={() => setViewMode(v)} title={label}
              className={`min-h-[36px] px-3 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${CLICKABLE} ${viewMode === v ? 'bg-blue-600 !text-white' : 'text-slate-600 hover:text-slate-900'}`}>
              {icon}<span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="card mb-5 p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex-1 min-w-[220px]">
            <span className="sr-only">Tìm hoạt động</span>
            <SearchOutlined className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input className="input w-full !pl-9 !min-h-[40px] !py-1.5" placeholder="Tìm kiếm hoạt động..." value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          <select className="select !min-h-[40px] !py-1.5 w-full sm:w-auto" aria-label="Lọc theo mục điểm" value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="">Tất cả mục điểm</option>
            {DRL_SECTIONS.map(s => <option key={s.name} value={s.name}>{s.article}. {s.name}</option>)}
          </select>
          <select className="select !min-h-[40px] !py-1.5 w-full sm:w-auto" aria-label="Lọc theo hình thức" value={filterMode} onChange={e => setFilterMode(e.target.value)}>
            <option value="">Online + Offline</option>
            <option value="offline">Offline</option>
            <option value="online">Online</option>
          </select>
          <select className="select !min-h-[40px] !py-1.5 w-full sm:w-auto" aria-label="Lọc theo học kỳ" value={semesterId} onChange={e => setSemesterId(e.target.value)}>
            <option value="">Tất cả học kỳ</option>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}</option>)}
          </select>
          <button type="button" onClick={() => setShowDates(v => !v)} aria-expanded={showDates} className={`btn-secondary !min-h-[40px] !py-1.5 text-sm gap-1.5 ${(from || to) ? '!border-blue-600 !text-blue-700' : ''}`}>
            <CalendarOutlined aria-hidden="true" /> Ngày{(from || to) ? ' •' : ''}
          </button>
          {hasFilter && <button onClick={clearFilters} className="btn-secondary !min-h-[40px] !py-1.5 text-sm">Xóa lọc</button>}
        </div>
        {showDates && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <label className="flex items-center gap-2">Từ
              <input type="date" className="input !w-auto !min-h-[36px] !py-1" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} />
            </label>
            <label className="flex items-center gap-2">đến
              <input type="date" className="input !w-auto !min-h-[36px] !py-1" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
            </label>
          </div>
        )}
      </div>

      {loading ? (
        <div role="status" aria-busy="true" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <span className="sr-only">Đang tải danh sách hoạt động</span>
          {Array.from({ length: 6 }, (_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card"><EmptyState text={hasFilter ? 'Không có hoạt động nào phù hợp bộ lọc.' : 'Chưa có hoạt động nào.'} actionLabel={hasFilter ? 'Xóa bộ lọc' : undefined} onAction={hasFilter ? clearFilters : undefined} /></div>
      ) : (
        <>
          {viewMode === 'list' && (
            <div className="card overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="table-header">
                      <th className="text-left px-4 py-3">Hoạt động</th>
                      <th className="text-left px-4 py-3">Điểm</th>
                      <th className="text-left px-4 py-3">Thời gian</th>
                      <th className="text-left px-4 py-3">Chỗ</th>
                      <th className="text-left px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3"><span className="sr-only">Thao tác</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {shown.map(a => {
                      const drl = drlPointsLabel(a.points, a.category, a.ruleCode)
                      const myStatus = mine.get(a.id)
                      const left = a.capacity ? a.capacity - a.registered : null
                      return (
                        <tr key={a.id} className="table-row">
                          <td className="px-4 py-3 whitespace-normal min-w-[260px]">
                            <div className="flex items-center gap-3">
                              {a.imageUrl
                                ? <img src={a.imageUrl} alt="" loading="lazy" className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200" />
                                : <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-sky-400 shrink-0" aria-hidden="true" />}
                              <div className="min-w-0">
                                <button onClick={() => navigate(`/student/activities/${a.id}`)} className={`text-left font-semibold text-slate-800 hover:text-blue-700 line-clamp-2 ${CLICKABLE}`} title={a.title}>{a.title}</button>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                  <span className={`font-semibold ${a.online ? 'text-blue-700' : 'text-slate-600'}`}>{a.online ? 'Online' : 'Offline'}</span>
                                  <span aria-hidden="true">·</span><span className="truncate max-w-[200px]" title={a.category}>{a.category}</span>
                                  {myStatus && <span className="font-semibold text-emerald-700">· {myStatus === 'Đã tham gia' ? 'Bạn đã tham gia' : 'Bạn đã đăng ký'}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-emerald-700 font-semibold whitespace-nowrap">{drl ? `+${drl.points}` : '—'}</td>
                          <td className="px-4 py-3 text-slate-600 text-xs whitespace-nowrap">{fmtTime(a.startAt)}{a.endAt ? <><br />→ {fmtTime(a.endAt)}</> : ''}</td>
                          <td className="px-4 py-3 text-slate-600 text-xs whitespace-nowrap">{a.registrable === false ? '—' : a.capacity ? (left! <= 0 ? 'Đã đủ chỗ' : `${a.registered}/${a.capacity}`) : `${a.registered} người`}</td>
                          <td className="px-4 py-3">{statusBadge(a.status)}</td>
                          <td className="px-4 py-3 text-right"><button onClick={() => navigate(`/student/activities/${a.id}`)} className="btn-secondary text-xs py-1 whitespace-nowrap">Xem</button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className={`${viewMode === 'list' ? 'hidden' : 'grid'} grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-4`}>
            {shown.map(a => {
              const drl = drlPointsLabel(a.points, a.category, a.ruleCode)
              const myStatus = mine.get(a.id)
              const open = a.status === 'Đang mở'
              const left = a.capacity ? a.capacity - a.registered : null
              const pct = a.capacity ? Math.min(Math.round((a.registered / a.capacity) * 100), 100) : 0
              const full = left !== null && left <= 0
              return (
                <article key={a.id} className="card overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                  {/* Ảnh bìa (giữ chỗ cố định, tải lười) hoặc dải màu thay thế */}
                  <div className={`relative shrink-0 ${a.imageUrl ? 'h-40 bg-slate-100' : 'h-24 bg-gradient-to-br from-blue-500 to-sky-400'}`}>
                    {a.imageUrl && <img src={a.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                      <span className="min-w-0 flex items-center gap-1.5">
                        <span className="min-w-0 truncate text-xs font-semibold px-2.5 py-1 rounded-full bg-white/90 text-slate-700 shadow-sm" title={a.category}>{a.category}</span>
                        <span className={`shrink-0 text-xs font-semibold px-2 py-1 rounded-full shadow-sm ${a.online ? 'bg-blue-600 text-white' : 'bg-slate-800/80 text-white'}`}>{a.online ? 'Online' : 'Offline'}</span>
                      </span>
                      <span className="shrink-0 bg-white/95 rounded-full">{statusBadge(a.status)}</span>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div>
                      {myStatus && (
                        <div className="mb-2"><Chip tone="green"><CheckCircleOutlined className="mr-1" aria-hidden="true" />{myStatus === 'Đã tham gia' ? 'Bạn đã tham gia' : 'Bạn đã đăng ký'}</Chip></div>
                      )}
                      <h3 className="text-base font-bold leading-snug line-clamp-2">
                        <button onClick={() => navigate(`/student/activities/${a.id}`)} className={`text-left text-slate-800 hover:text-blue-700 ${CLICKABLE}`} title={a.title}>{a.title}</button>
                      </h3>
                      {a.unit && <p className="text-xs text-slate-500 mt-1 truncate" title={a.unit}>{a.unit}</p>}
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
                      {a.location && <li className="flex gap-2"><EnvironmentOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span className="truncate" title={a.location ?? undefined}>{a.location ?? 'Chưa xác định'}</span></li>}
                    </ul>

                    {/* Số chỗ: thanh tiến độ kèm chữ, không chỉ dựa vào màu */}
                    {a.registrable === false ? null : a.capacity ? (
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-600">{a.registered}/{a.capacity} người</span>
                          <span className={`font-semibold ${full ? 'text-red-700' : left! <= 5 ? 'text-amber-700' : 'text-emerald-700'}`}>{full ? 'Đã đủ chỗ' : `Còn ${left} chỗ`}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Đã đăng ký ${a.registered} trên ${a.capacity} chỗ`}>
                          <div className={`h-full rounded-full ${full ? 'bg-red-500' : left! <= 5 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-600">{a.registered} người đăng ký · không giới hạn số lượng</div>
                    )}

                    <button onClick={() => navigate(`/student/activities/${a.id}`)} className={`${open && !myStatus && !full && a.registrable !== false ? 'bg-blue-600 text-white hover:bg-blue-700' : 'btn-secondary'} inline-flex items-center justify-center rounded-lg min-h-[44px] px-4 text-sm w-full font-semibold transition-colors`}>
                      {myStatus || a.registrable === false ? 'Xem chi tiết' : open && !full ? 'Đăng ký ngay' : 'Xem chi tiết'}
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
