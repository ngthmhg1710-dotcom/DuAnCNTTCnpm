import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircleOutlined } from '@ant-design/icons'
import { getCriteriaProgress, type CriteriaProgress } from '../../lib/api'
import { CLICKABLE } from '../../components/ui/DashboardParts'
import { PageHeader, StateCard } from '../../components/ui/PageParts'

// Mỗi nhóm một màu để dễ phân biệt; tên và số liệu vẫn có bằng chữ.
const BARS = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-slate-500', 'bg-red-500']

export default function StudentCriteria() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState<CriteriaProgress[]>([])
  const [semester, setSemester] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    getCriteriaProgress()
      .then(d => { setGroups(d.items); setSemester(d.semester) })
      .catch(() => setError('Không tải được tiến độ. Vui lòng thử lại.'))
      .finally(() => setLoading(false))
  }, [])
  const overall = groups.length ? Math.round(groups.reduce((s, g) => s + g.pct, 0) / groups.length) : 0
  const completedGroups = groups.filter(g => g.pct === 100).length
  const circumference = 2 * Math.PI * 44

  return (
    <div className="page-container">
      <PageHeader title="Tiến độ hoạt động của tôi" subtitle="Thông tin hỗ trợ theo dõi, không phải chấm điểm rèn luyện chính thức." />

      {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3">{error}</div>}

      {/* Tổng quan */}
      <section className="card p-5 sm:p-6 mb-5 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-32 h-32 shrink-0" role="img" aria-label={`Tiến độ tổng thể ${overall}%`}>
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#e2e8f0" strokeWidth="9" />
            <circle cx="50" cy="50" r="44" fill="none" stroke="#2563eb" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(circumference * overall) / 100} ${circumference}`} />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-slate-800">{overall}%</div>
        </div>
        <div className="text-center sm:text-left">
          <h2 className="text-base font-semibold text-slate-800">Tiến độ tổng thể</h2>
          <p className="text-sm text-slate-500 mt-0.5">{semester ?? 'Chưa có học kỳ'}</p>
          <p className="text-sm text-slate-700 mt-3 max-w-md">
            Đã hoàn thành <strong>{completedGroups}/{groups.length}</strong> nhóm tiêu chí. Tiếp tục tham gia hoạt động để hoàn thành các nhóm còn lại.
          </p>
        </div>
      </section>

      {loading && <StateCard text="Đang tải..." />}
      {!loading && !error && groups.length === 0 && <StateCard text="Chưa có tiêu chí nào cho học kỳ này." />}

      {/* Từng nhóm */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g, i) => {
          const done = g.pct === 100
          return (
            <button
              key={g.id}
              onClick={() => navigate(`/student/criteria/${g.id}`)}
              aria-label={`Xem chi tiết ${g.name}`}
              className={`card p-5 text-left flex flex-col hover:shadow-md hover:border-slate-300 ${CLICKABLE}`}
            >
              <span className="flex items-start gap-2 min-h-[2.5rem]">
                <i className={`mt-1.5 inline-block w-2.5 h-2.5 rounded-full shrink-0 ${BARS[i % BARS.length]}`} aria-hidden="true" />
                <span className="text-sm font-semibold text-slate-800 leading-snug">{g.name}</span>
              </span>
              <span className="flex items-end justify-between mt-3">
                <span className="text-2xl font-bold text-slate-800">{g.current}<span className="text-sm font-medium text-slate-500"> / {g.required} hoạt động</span></span>
                <span className={`text-sm font-semibold ${done ? 'text-emerald-700' : g.pct > 0 ? 'text-amber-700' : 'text-red-600'}`}>{g.pct}%</span>
              </span>
              <span className="block h-2 rounded-full bg-slate-100 overflow-hidden mt-3">
                <span className={`block h-full rounded-full ${BARS[i % BARS.length]}`} style={{ width: `${g.pct}%` }} />
              </span>
              <span className="flex items-center justify-between gap-2 mt-3 text-sm">
                {done
                  ? <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium"><CheckCircleOutlined aria-hidden="true" /> Đã hoàn thành</span>
                  : <span className="text-slate-600">Còn thiếu {g.missing} hoạt động</span>}
                <span className="font-semibold text-blue-700 whitespace-nowrap">Xem chi tiết</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
