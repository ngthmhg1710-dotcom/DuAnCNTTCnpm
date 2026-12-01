import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CalendarOutlined } from '@ant-design/icons'
import { getCriteriaProgressDetail, type CriteriaProgressDetail } from '../../lib/api'
import { EmptyState } from '../../components/ui/DashboardParts'
import { BackLink, PageHeader, StateCard } from '../../components/ui/PageParts'

const fmt = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

// Gợi ý hoạt động còn thiếu của một nhóm tiêu chí: các hoạt động sắp diễn ra cùng nhóm mà sinh viên chưa đăng ký.
export default function CriteriaSuggestions() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [g, setG] = useState<CriteriaProgressDetail | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    getCriteriaProgressDetail(id!).then(setG).catch(() => setError('Không tìm thấy tiêu chí.'))
  }, [id])

  if (error || !g) {
    return (
      <div className="page-container max-w-3xl">
        <BackLink />
        <StateCard text={error || 'Đang tải...'} />
      </div>
    )
  }

  return (
    <div className="page-container max-w-3xl">
      <BackLink />
      <PageHeader
        title={`Gợi ý hoạt động: ${g.group}`}
        subtitle={<>
          {g.missing > 0 ? `Còn thiếu ${g.missing} hoạt động (đã tham gia ${g.current}/${g.required}). ` : 'Bạn đã đủ số hoạt động của nhóm này. '}
          Dưới đây là các hoạt động sắp diễn ra phù hợp.
        </>}
      />

      {g.recommended.length === 0 ? (
        <div className="card"><EmptyState text="Hiện chưa có hoạt động nào sắp diễn ra thuộc nhóm này." actionLabel="Xem tất cả hoạt động" onAction={() => navigate('/student/activities')} /></div>
      ) : (
        <ul className="space-y-3">
          {g.recommended.map(r => (
            <li key={r.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-base font-semibold text-slate-800">{r.name}</div>
                <div className="flex items-center gap-2 text-sm text-slate-600 mt-1">
                  <CalendarOutlined className="text-slate-400" aria-hidden="true" />
                  {r.unit || 'Khoa Công nghệ thông tin'} · {fmt(r.time)}
                </div>
              </div>
              <button onClick={() => navigate(`/student/activities/${r.id}`)} className="btn-primary justify-center shrink-0">Xem & đăng ký</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
