import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getCriteriaProgressDetail, type CriteriaProgressDetail } from '../../lib/api'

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

  if (error) return <div className="page-container"><div className="card p-6 text-sm text-red-600">{error}</div></div>
  if (!g) return <div className="page-container text-sm text-slate-500">Đang tải...</div>

  return (
    <div className="page-container max-w-3xl">
      <button onClick={() => navigate(-1)} className="text-slate-400 text-sm hover:text-slate-600 mb-5 flex items-center gap-1">← Quay lại</button>
      <h1 className="text-xl font-bold text-slate-800 mb-1">Gợi ý hoạt động: {g.group}</h1>
      <p className="text-slate-500 text-sm mb-5">
        {g.missing > 0 ? `Còn thiếu ${g.missing} hoạt động (đã tham gia ${g.current}/${g.required}). ` : 'Bạn đã đủ số hoạt động của nhóm này. '}
        Dưới đây là các hoạt động sắp diễn ra phù hợp.
      </p>

      {g.recommended.length === 0 ? (
        <div className="card p-8 text-center text-slate-400 text-sm">
          Hiện chưa có hoạt động nào sắp diễn ra thuộc nhóm này.
          <div><button onClick={() => navigate('/student/activities')} className="btn-secondary text-xs mt-3">Xem tất cả hoạt động</button></div>
        </div>
      ) : (
        <div className="space-y-3">
          {g.recommended.map(r => (
            <div key={r.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800">{r.name}</div>
                <div className="text-xs text-slate-500 mt-1">{r.unit || 'Khoa Công nghệ thông tin'} · {fmt(r.time)}</div>
              </div>
              <button onClick={() => navigate(`/student/activities/${r.id}`)} className="btn-primary text-xs shrink-0 self-start sm:self-auto">Xem & đăng ký</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
