import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BellOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  RightOutlined,
  SearchOutlined,
  TeamOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import { getActivities, getCriteriaProgress, getCurrentUser, getMyDeclarationStatuses, getNotifications, getStudentRegistrations, type Activity, type CurrentUser, type NotificationItem, type RegisteredActivityItem } from '../../lib/api'
import { CLICKABLE, DashboardHeader, EmptyState, PanelHeading, greetingByHour } from '../../components/ui/DashboardParts'

// Mỗi tiêu chí một màu để dễ phân biệt; số điểm và tên vẫn có bằng chữ.
const BARS = ['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-slate-500', 'bg-red-500']
const NEXT_RANK: [number, string][] = [[50, 'Trung bình'], [65, 'Khá'], [80, 'Tốt'], [90, 'Xuất sắc']]

const chip = 'text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap'

export default function StudentDashboard() {
  const navigate = useNavigate()
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<'all' | 'open' | 'upcoming'>('all')
  const now = new Date()
  const [mine, setMine] = useState<RegisteredActivityItem[] | null>(null)
  const [pendingDecl, setPendingDecl] = useState<number | null>(null)
  const [notices, setNotices] = useState<NotificationItem[]>([])
  const [progress, setProgress] = useState<Awaited<ReturnType<typeof getCriteriaProgress>> | null>(null)

  useEffect(() => {
    getCurrentUser().then(setUser).catch(() => {})
    getActivities().then(list => setActivities(list || [])).catch(() => setActivities([]))
    getCriteriaProgress().then(setProgress).catch(() => {})
    getStudentRegistrations().then(setMine).catch(() => setMine([]))
    getMyDeclarationStatuses().then(l => setPendingDecl(l.filter(x => x === 'Chờ xử lý' || x === 'Cần bổ sung').length)).catch(() => {})
    getNotifications().then(l => setNotices(l.slice(0, 2))).catch(() => {})
  }, [])

  const firstName = user?.name?.trim().split(/\s+/).pop() || 'bạn'
  // Giai đoạn theo thời gian thật: 0 đang diễn ra, 1 sắp diễn ra, 2 đã kết thúc/hủy. Không có giờ kết thúc thì tính hết ngày bắt đầu.
  const phase = (a: { status: string; startAt: string; endAt: string | null }) => {
    if (a.status === 'Đã hủy') return 2
    const t = Date.now()
    const start = new Date(a.startAt)
    const end = a.endAt ? +new Date(a.endAt) : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1).getTime()
    return t >= end ? 2 : t >= +start ? 0 : 1
  }
  const visibleActivities = activities
    .filter(activity => {
      const matchesSearch = !search ||
        activity.title.toLowerCase().includes(search.toLowerCase()) ||
        activity.category?.toLowerCase().includes(search.toLowerCase())
      const p = phase(activity)
      return matchesSearch && (tab === 'open' ? p === 0 : tab === 'upcoming' ? p === 1 : true)
    })
    .sort((x, y) => phase(x) - phase(y) || (phase(x) === 2 ? +new Date(y.startAt) - +new Date(x.startAt) : +new Date(x.startAt) - +new Date(y.startAt)))
    .slice(0, 3)

  const criteria = progress?.items ?? []
  const missing = criteria.filter(c => c.missing > 0)
  const score = progress?.estimated ?? 0
  const maxTotal = progress?.maxTotal ?? 0
  const pct = maxTotal ? Math.min(Math.round((score / maxTotal) * 100), 100) : 0
  const next = NEXT_RANK.find(([min]) => score < min && min <= maxTotal)
  const circumference = 2 * Math.PI * 44

  const registeredCount = mine?.filter(m => m.status === 'Đã đăng ký' && !m.cancelled).length
  const attendedCount = mine?.filter(m => m.status === 'Đã tham gia').length
  const upcoming = (mine ?? []).filter(m => m.status === 'Đã đăng ký' && !m.cancelled && new Date(m.startAt) > now).sort((x, y) => +new Date(x.startAt) - +new Date(y.startAt)).slice(0, 3)

  const myStats: [string, number | null | undefined, string, string][] = [
    ['Đã đăng ký', registeredCount, 'Chờ diễn ra', '/student/registered'],
    ['Đã tham gia', attendedCount, 'Đã điểm danh', '/student/history'],
    ['Khai báo đang chờ', pendingDecl, 'Chờ cán bộ xử lý', '/student/declarations'],
  ]

  return (
    <div className="page-container student-dashboard">
      <DashboardHeader
        eyebrow={progress?.semester ?? 'Chưa có học kỳ'}
        title={`${greetingByHour(now.getHours())}, ${firstName}.`}
        subtitle="Theo dõi điểm rèn luyện và các hoạt động sắp tới của bạn."
      />

      {/* Điểm rèn luyện + hoạt động của tôi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <section className="card p-5 lg:col-span-2">
          <PanelHeading title="Điểm rèn luyện ước tính" hint="Điểm tham khảo, không phải điểm chính thức." actionLabel="Xem chi tiết" onAction={() => navigate('/student/history')} />
          <div className="flex flex-col sm:flex-row sm:items-center gap-6 mt-2">
            <div className="relative w-28 h-28 shrink-0 mx-auto sm:mx-0" role="img" aria-label={progress ? `${score} trên ${maxTotal} điểm` : 'Chưa có số liệu'}>
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="44" fill="none" stroke="#e2e8f0" strokeWidth="9" />
                <circle cx="50" cy="50" r="44" fill="none" stroke="#2563eb" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(circumference * pct) / 100} ${circumference}`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
                <span className="text-2xl font-bold text-slate-800">{progress ? score : '—'}</span>
                <span className="text-xs text-slate-500">/ {maxTotal}</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-slate-600">Xếp loại dự kiến:</span>
                <span className={`${chip} bg-blue-50 text-blue-700`}>{progress?.rank ?? '—'}</span>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                  <span>Tiến độ hoàn thành</span>
                  <span className="font-semibold text-slate-800">{pct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ điểm rèn luyện">
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <p className="text-sm text-slate-700 mt-3">
                {next
                  ? <>Cần thêm <strong>{next[0] - score} điểm</strong> để đạt loại {next[1]} (từ {next[0]} điểm).</>
                  : maxTotal ? 'Bạn đã đạt mức cao nhất có thể theo cấu hình hiện tại.' : 'Học kỳ này chưa cấu hình điểm cho tiêu chí.'}
              </p>
              <p className="text-xs text-slate-500 mt-1">Ước tính từ hoạt động đã tham gia trong học kỳ. Điểm chính thức do Khoa/Trường công bố.</p>
            </div>
          </div>
        </section>

        <section className="card p-5">
          <PanelHeading title="Hoạt động của tôi" hint="Tình hình đăng ký và khai báo." />
          <ul className="divide-y divide-slate-100">
            {myStats.map(([name, value, state, to]) => (
              <li key={name}>
                <button onClick={() => navigate(to)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                  <span className="min-w-[2.5rem] h-10 px-2 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center text-base font-bold">{value ?? '—'}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">{name}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">{state}</span>
                  </span>
                  <RightOutlined className="text-xs text-slate-400" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Tiêu chí rèn luyện */}
      {criteria.length > 0 && (
        <section className="mb-5" aria-label="Tiêu chí rèn luyện">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {criteria.map((c, i) => {
              const done = c.required ? Math.min(Math.round((c.current / c.required) * 100), 100) : 0
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(`/student/criteria/${c.id}`)}
                  aria-label={`Xem chi tiết tiêu chí ${c.group}`}
                  className={`card p-4 text-left hover:shadow-md hover:border-slate-300 ${CLICKABLE}`}
                >
                  <span className="flex items-start gap-2">
                    <i className={`mt-1.5 inline-block w-2.5 h-2.5 rounded-full shrink-0 ${BARS[i % BARS.length]}`} aria-hidden="true" />
                    <span className="text-sm font-semibold text-slate-800 leading-snug">{c.group}</span>
                  </span>
                  <span className="flex items-baseline gap-1 mt-2">
                    <span className="text-2xl font-bold text-slate-800">{c.earned ?? 0}</span>
                    <span className="text-sm text-slate-500">/ {c.points ?? 0} điểm</span>
                  </span>
                  <span className="block h-2 rounded-full bg-slate-100 overflow-hidden mt-3">
                    <span className={`block h-full rounded-full ${BARS[i % BARS.length]}`} style={{ width: `${done}%` }} />
                  </span>
                  <span className="flex items-center justify-between gap-2 mt-2 text-xs text-slate-600">
                    <span>Đã tham gia {c.current}/{c.required} hoạt động</span>
                    <span className="font-semibold text-blue-700 whitespace-nowrap">Xem chi tiết</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Nhóm hoạt động còn thiếu */}
      {missing.length > 0 && (
        <section className="card p-5 mb-5">
          <PanelHeading title="Nhóm hoạt động còn thiếu" hint="Tham gia thêm để hoàn thành tiêu chí." actionLabel="Tìm hoạt động" onAction={() => navigate('/student/activities')} />
          <ul className="divide-y divide-slate-100">
            {missing.map(c => (
              <li key={c.id}>
                <button onClick={() => navigate(`/student/criteria/${c.id}/suggestions`)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                  <span className="w-12 h-12 rounded-lg bg-blue-50 text-blue-700 flex flex-col items-center justify-center shrink-0 leading-tight">
                    <span className="text-lg font-bold">{c.missing}</span>
                    <span className="text-[11px] font-semibold">HĐ</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">{c.group}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">{c.name} · đã tham gia {c.current}/{c.required} hoạt động</span>
                  </span>
                  <span className="text-sm font-semibold text-blue-700 whitespace-nowrap">Xem gợi ý <RightOutlined className="text-xs" aria-hidden="true" /></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Khai báo */}
      <section className="rounded-xl border border-blue-100 bg-blue-50 p-5 mb-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <span className="w-11 h-11 rounded-xl bg-white text-blue-600 flex items-center justify-center text-lg shrink-0" aria-hidden="true"><FileTextOutlined /></span>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-slate-800">Đã tham gia hoạt động nhưng chưa được ghi nhận?</h2>
          <p className="text-sm text-slate-600 mt-0.5">Chọn hoạt động và gửi minh chứng để được xác nhận và ghi nhận điểm rèn luyện.</p>
        </div>
        <button onClick={() => navigate('/student/declarations/create')} className="btn-primary justify-center">
          <FileTextOutlined /> Khai báo hoạt động
        </button>
      </section>

      {/* Hoạt động nổi bật */}
      <section className="mb-5">
        <PanelHeading title="Hoạt động nổi bật" hint="Các hoạt động đang mở đăng ký và sắp diễn ra." actionLabel="Xem tất cả" onAction={() => navigate('/student/activities')} />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="inline-flex self-start rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Lọc hoạt động">
            {([
              ['all', 'Tất cả'],
              ['open', 'Đang diễn ra'],
              ['upcoming', 'Sắp diễn ra'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={`px-3.5 py-1.5 rounded-md text-sm font-semibold ${CLICKABLE} ${tab === value ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="relative sm:w-64">
            <span className="sr-only">Tìm hoạt động</span>
            <SearchOutlined className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Tìm hoạt động" className="input w-full !pl-9" />
          </label>
        </div>

        {visibleActivities.length === 0 ? (
          <div className="card"><EmptyState text="Không tìm thấy hoạt động phù hợp." /></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleActivities.map(activity => {
              const date = new Date(activity.startAt)
              return (
                <article key={activity.id} className="card overflow-hidden flex flex-col">
                  <button
                    className={`flex-1 p-4 text-left hover:bg-slate-50 ${CLICKABLE}`}
                    onClick={() => navigate(`/student/activities/${activity.id}`)}
                    aria-label={`Xem chi tiết ${activity.title}`}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="flex flex-wrap gap-1.5">
                        <span className={`${chip} bg-slate-100 text-slate-700`}>{activity.category || 'Hoạt động sinh viên'}</span>
                        <span className={`${chip} ${activity.status === 'Đang mở' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{activity.status}</span>
                      </span>
                      <span className="w-14 shrink-0 rounded-lg border border-slate-200 bg-white py-1.5 text-center leading-tight">
                        <span className="block text-xl font-bold text-slate-800">{date.getDate()}</span>
                        <span className="block text-[11px] font-semibold uppercase text-slate-500">Thg {date.getMonth() + 1}</span>
                      </span>
                    </span>
                    <h3 className="mt-3 text-base font-semibold text-slate-800 leading-snug">{activity.title}</h3>
                    <span className="mt-3 flex flex-col gap-1.5 text-xs text-slate-600">
                      {activity.online
                        ? <span className="flex items-center gap-2"><EnvironmentOutlined aria-hidden="true" /> Online · làm qua form</span>
                        : <>
                            <span className="flex items-center gap-2"><TeamOutlined aria-hidden="true" /> {activity.registered}/{activity.capacity || '—'} người</span>
                            <span className="flex items-center gap-2"><EnvironmentOutlined aria-hidden="true" /> {activity.location || 'Chưa cập nhật'}</span>
                          </>}
                      {activity.points ? <span className="flex items-center gap-2"><TrophyOutlined aria-hidden="true" /> +{activity.points} điểm · {activity.category}</span> : null}
                    </span>
                  </button>
                  <button className={`border-t border-slate-100 px-4 py-3 text-right text-sm font-semibold text-blue-700 hover:bg-slate-50 ${CLICKABLE}`} onClick={() => navigate(`/student/activities/${activity.id}`)}>
                    Xem chi tiết <RightOutlined className="text-xs" aria-hidden="true" />
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Lịch sắp tới + Thông báo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="card p-5">
          <PanelHeading title="Lịch sắp tới" actionLabel="Xem lịch" onAction={() => navigate('/student/registered')} />
          {upcoming.length ? (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((m, index) => {
                const date = new Date(m.startAt)
                return (
                  <li key={m.id}>
                    <button onClick={() => navigate(`/student/activities/${m.activityId}`)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                      <span className="w-12 h-12 rounded-lg bg-blue-50 text-blue-700 flex flex-col items-center justify-center shrink-0 leading-tight">
                        <span className="text-lg font-bold">{date.getDate()}</span>
                        <span className="text-[11px] font-semibold">Thg {date.getMonth() + 1}</span>
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-slate-800 truncate">{m.activity}</span>
                        <span className="block text-xs text-slate-500 mt-0.5 truncate">{m.location || 'Chưa cập nhật'}</span>
                      </span>
                      <span className={`${chip} ${index === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{index === 0 ? 'Sắp tới' : 'Đã đăng ký'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : <EmptyState text="Bạn chưa đăng ký hoạt động sắp tới nào." />}
        </section>

        <section className="card p-5">
          <PanelHeading title="Thông báo mới" actionLabel="Xem tất cả" onAction={() => navigate('/student/notifications')} />
          {notices.length ? (
            <ul className="divide-y divide-slate-100">
              {notices.map(n => (
                <li key={n.id}>
                  <button onClick={() => navigate('/student/notifications')} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${n.read ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-600'}`} aria-hidden="true"><BellOutlined /></span>
                    <span className="flex-1 min-w-0">
                      <span className={`block text-sm text-slate-800 truncate ${n.read ? '' : 'font-semibold'}`}>{n.title}</span>
                      <span className="block text-xs text-slate-500 mt-0.5">{n.time}</span>
                    </span>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" aria-label="Chưa đọc" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : <EmptyState text="Chưa có thông báo." />}
        </section>
      </div>
    </div>
  )
}
