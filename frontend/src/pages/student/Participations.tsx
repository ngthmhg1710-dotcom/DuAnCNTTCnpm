import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppstoreOutlined, CalendarOutlined, SearchOutlined, TrophyOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { statusBadge } from '../../components/ui/Badge'
import { getStudentRegistrations, type RegisteredActivityItem } from '../../lib/api'
import { drlPointsLabel } from '../../data/drl'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { PageHeader, StateCard } from '../../components/ui/PageParts'
import { usePaged } from '../../components/ui/Pagination'
import { has } from '../../lib/text'

export default function StudentParticipations() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<RegisteredActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')

  useEffect(() => {
    getStudentRegistrations()
      .then(r => setRows(r.filter(x => x.status === 'Đã tham gia' && !x.cancelled)))
      .catch(() => setRows([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = rows.filter(p => has(p.activity, search))
  const total = filtered.reduce((sum, p) => sum + (p.points ?? 0), 0)
  const { rows: pageRows, pager } = usePaged(filtered, search)

  return (
    <div className="page-container">
      <PageHeader
        title="Hoạt động đã tham gia"
        subtitle="Các hoạt động cán bộ đã xác nhận bạn có mặt. Mỗi mục được ghi nhận tối đa 20 điểm theo quy chế (điểm tham khảo)."
      />

      <div className="card mb-5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <label className="relative sm:w-72">
          <span className="sr-only">Tìm hoạt động</span>
          <SearchOutlined className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input className="input w-full !pl-9" placeholder="Tìm kiếm..." value={search} onChange={e => setSearch(e.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          {!loading && filtered.length > 0 && (
            <div className="text-sm text-slate-600">{filtered.length} hoạt động · tổng <strong className="text-emerald-700">+{total} điểm</strong> tham khảo</div>
          )}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 shrink-0" role="group" aria-label="Kiểu hiển thị">
            {([['list', 'Danh sách', <UnorderedListOutlined />], ['grid', 'Dạng thẻ', <AppstoreOutlined />]] as const).map(([v, label, icon]) => (
              <button key={v} type="button" aria-pressed={viewMode === v} onClick={() => setViewMode(v)} title={label}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${CLICKABLE} ${viewMode === v ? 'bg-blue-600 !text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                {icon}<span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : filtered.length === 0 ? (
        <div className="card"><EmptyState text={search ? 'Không có hoạt động nào khớp từ khóa.' : 'Chưa có hoạt động nào được xác nhận tham gia.'} actionLabel={search ? undefined : 'Tìm hoạt động'} onAction={search ? undefined : () => navigate('/student/activities')} /></div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {pageRows.map(p => (
            <article key={p.id} className="card overflow-hidden flex flex-col hover:shadow-md transition-shadow">
              <div className={`relative shrink-0 ${p.imageUrl ? 'h-40 bg-slate-100' : 'h-24 bg-gradient-to-br from-blue-500 to-sky-400'}`}>
                {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />}
                <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold px-2.5 py-1 rounded-full bg-white/90 text-slate-700 shadow-sm" title={p.category}>{p.category ?? 'Hoạt động'}</span>
                  <span className="shrink-0 bg-white/95 rounded-full">{statusBadge(p.status)}</span>
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div>
                  <h3 className="text-base font-bold leading-snug line-clamp-2">
                    <button onClick={() => navigate(`/student/activities/${p.activityId}`)} className={`text-left text-slate-800 hover:text-blue-700 ${CLICKABLE}`} title={p.activity}>{p.activity}</button>
                  </h3>
                  {p.unit && <p className="text-xs text-slate-500 mt-1 truncate" title={p.unit}>{p.unit}</p>}
                </div>
                {p.points ? (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2">
                    <TrophyOutlined aria-hidden="true" /><span><span className="font-bold">+{p.points} điểm</span> · {drlPointsLabel(p.points, p.category, p.ruleCode)?.section ?? p.category}</span>
                  </div>
                ) : null}
                <div className="flex gap-2 text-xs text-slate-600 pt-3 border-t border-slate-100 mt-auto"><CalendarOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span>{p.time}</span></div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="table-header">
                  <th className="text-left px-4 py-3">Hoạt động</th>
                  <th className="text-left px-4 py-3">Cộng vào mục</th>
                  <th className="text-left px-4 py-3">Điểm</th>
                  <th className="text-left px-4 py-3">Thời gian</th>
                  <th className="text-left px-4 py-3">Đơn vị tổ chức</th>
                  <th className="text-left px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.map(p => (
                  <tr key={p.id} className="table-row">
                    <td className="px-4 py-3 font-medium text-slate-800 whitespace-normal leading-snug">
                      <div className="flex items-center gap-3">
                        {p.imageUrl
                          ? <img src={p.imageUrl} alt="" loading="lazy" className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-200" />
                          : <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-sky-400 shrink-0" aria-hidden="true" />}
                        <button onClick={() => navigate(`/student/activities/${p.activityId}`)} className={`text-left hover:text-blue-700 hover:underline rounded ${CLICKABLE}`}>{p.activity}</button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-normal">{drlPointsLabel(p.points, p.category, p.ruleCode)?.section ?? p.category ?? '—'}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{p.points ? `+${p.points}` : '—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs whitespace-normal">{p.time}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{p.unit ?? '—'}</td>
                    <td className="px-4 py-3">{statusBadge(p.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {(filtered).length > 10 && <div className="card mt-4">{pager}</div>}
    </div>
  )
}
