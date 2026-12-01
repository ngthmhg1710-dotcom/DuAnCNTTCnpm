import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { WarningOutlined } from '@ant-design/icons'
import { getCriteriaProgressDetail, type CriteriaProgressDetail } from '../../lib/api'
import { getDrlRuleRows } from '../../data/drl'
import { statusBadge } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/DashboardParts'
import { BackLink, PageHeader, Section, StateCard } from '../../components/ui/PageParts'

export default function CriteriaDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [g, setG] = useState<CriteriaProgressDetail | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    getCriteriaProgressDetail(id!).then(setG).catch(() => setError('Không tìm thấy tiêu chí.'))
  }, [id])

  if (error || !g) {
    return (
      <div className="page-container max-w-4xl">
        <BackLink />
        <StateCard text={error || 'Đang tải...'} />
      </div>
    )
  }
  const ruleRows = getDrlRuleRows(g.group, g.name)

  return (
    <div className="page-container max-w-4xl">
      <BackLink />
      <PageHeader title={g.name} subtitle="Thông tin hỗ trợ theo dõi, không phải chấm điểm rèn luyện chính thức." />

      <div className="space-y-5">
        {g.missing > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-white text-amber-600 flex items-center justify-center shrink-0" aria-hidden="true"><WarningOutlined /></span>
            <div className="flex-1 text-sm text-amber-900">
              <strong>Còn thiếu {g.missing} hoạt động {g.group}.</strong> Cần {g.required}, hiện đã có {g.current}.
            </div>
            <button onClick={() => navigate(`/student/criteria/${g.id}/suggestions`)} className="btn-primary justify-center">Xem gợi ý hoạt động</button>
          </div>
        )}

        {ruleRows.length > 0 && (
          <section className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-800">Tiêu chí đánh giá và thang điểm</h2>
            </div>
            <div className="table-responsive-wrapper">
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="text-left px-5 py-3">Tiêu chí đánh giá</th>
                    <th className="text-left px-5 py-3 w-44">Thang điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ruleRows.map((row, index) => (
                    <tr key={`${row.criterion}-${index}`} className="table-row">
                      <td className="px-5 py-4 text-slate-700 leading-relaxed whitespace-normal">{row.criterion}</td>
                      <td className="px-5 py-4 font-bold text-slate-800 align-top">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-800">Hoạt động đã được ghi nhận</h2>
          </div>
          {g.done.length === 0 ? (
            <EmptyState text="Chưa có hoạt động nào được ghi nhận trong nhóm này." actionLabel="Tìm hoạt động" onAction={() => navigate('/student/activities')} />
          ) : (
            <div className="table-responsive-wrapper">
              <table className="w-full min-w-[500px] text-sm">
                <thead><tr className="table-header"><th className="text-left px-5 py-3">Tên hoạt động</th><th className="text-left px-5 py-3">Ngày</th><th className="text-left px-5 py-3">Trạng thái</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {g.done.map((d, i) => (
                    <tr key={i} className="table-row">
                      <td className="px-5 py-3 text-slate-800 font-medium whitespace-normal">{d.name}</td>
                      <td className="px-5 py-3 text-slate-600">{new Date(d.date).toLocaleDateString('vi-VN')}</td>
                      <td className="px-5 py-3">{statusBadge(d.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {g.recommended.length > 0 && (
          <Section title="Hoạt động đề xuất" hint="Các hoạt động sắp diễn ra thuộc nhóm này mà bạn chưa đăng ký.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {g.recommended.slice(0, 4).map(r => (
                <div key={r.id} className="rounded-lg border border-slate-200 p-4 flex flex-col">
                  <div className="text-sm font-semibold text-slate-800">{r.name}</div>
                  <div className="text-xs text-slate-500 mt-1">{r.unit} · {new Date(r.time).toLocaleDateString('vi-VN')}</div>
                  <button onClick={() => navigate(`/student/activities/${r.id}`)} className="btn-secondary text-sm mt-3 self-start">Xem hoạt động</button>
                </div>
              ))}
            </div>
            {g.recommended.length > 4 && (
              <button onClick={() => navigate(`/student/criteria/${g.id}/suggestions`)} className="text-sm font-semibold text-blue-700 hover:underline mt-3">Xem tất cả {g.recommended.length} gợi ý</button>
            )}
          </Section>
        )}
      </div>
    </div>
  )
}
