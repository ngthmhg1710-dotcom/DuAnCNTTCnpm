import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchOutlined } from '@ant-design/icons'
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
        {!loading && filtered.length > 0 && (
          <div className="text-sm text-slate-600">{filtered.length} hoạt động · tổng <strong className="text-emerald-700">+{total} điểm</strong> tham khảo</div>
        )}
      </div>

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : filtered.length === 0 ? (
        <div className="card"><EmptyState text={search ? 'Không có hoạt động nào khớp từ khóa.' : 'Chưa có hoạt động nào được xác nhận tham gia.'} actionLabel={search ? undefined : 'Tìm hoạt động'} onAction={search ? undefined : () => navigate('/student/activities')} /></div>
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
                      <button onClick={() => navigate(`/student/activities/${p.activityId}`)} className={`text-left hover:text-blue-700 hover:underline rounded ${CLICKABLE}`}>{p.activity}</button>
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
