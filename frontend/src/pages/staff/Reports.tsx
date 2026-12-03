import { useNavigate } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { CalendarOutlined, DownloadOutlined, HistoryOutlined, SafetyCertificateOutlined, TeamOutlined, WarningOutlined } from '@ant-design/icons'
import { Toast } from '../../components/ui/Toast'
import { downloadReport, type ReportType } from '../../lib/api'

const reports: { id: ReportType; title: string; desc: string; icon: ReactNode; tone: string }[] = [
  { id: 'students', title: 'Danh sách sinh viên tham gia', desc: 'Số hoạt động đã đăng ký, đã tham gia và mức tham gia của từng sinh viên.', icon: <TeamOutlined />, tone: 'bg-blue-50 text-blue-600' },
  { id: 'history', title: 'Lịch sử hoạt động', desc: 'Từng lượt đăng ký / tham gia: hoạt động, thời gian, trạng thái, điểm.', icon: <HistoryOutlined />, tone: 'bg-violet-50 text-violet-600' },
  { id: 'by-semester', title: 'Hoạt động theo học kỳ', desc: 'Số hoạt động, lượt đăng ký và tỷ lệ tham gia theo học kỳ và loại hoạt động.', icon: <CalendarOutlined />, tone: 'bg-emerald-50 text-emerald-600' },
  { id: 'low-participation', title: 'Sinh viên tham gia thấp', desc: 'Sinh viên dưới chuẩn tham gia, nhóm còn thiếu và đề xuất.', icon: <WarningOutlined />, tone: 'bg-amber-50 text-amber-600' },
  { id: 'verification', title: 'Báo cáo xác minh', desc: 'Danh sách khai báo minh chứng và trạng thái xử lý.', icon: <SafetyCertificateOutlined />, tone: 'bg-rose-50 text-rose-600' },
]

export default function StaffReports() {
  const navigate = useNavigate()
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState<ReportType | null>(null)
  const exportXlsx = async (id: ReportType) => {
    setBusy(id)
    try { await downloadReport(id) } catch { setToast('Không xuất được Excel. Vui lòng thử lại.') } finally { setBusy(null) }
  }
  return (
    <div className="page-container">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-800">Báo cáo</h1>
        <p className="text-slate-500 text-sm mt-1">Xem theo học kỳ, khóa, lớp, loại hoạt động và xuất Excel. Cần PDF thì mở báo cáo rồi bấm In / PDF.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {reports.map(r => (
          <div key={r.id} className="card p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${r.tone}`} aria-hidden="true">{r.icon}</span>
              <div className="min-w-0">
                <h2 className="font-semibold text-slate-800 leading-snug">{r.title}</h2>
                <p className="text-slate-500 text-xs mt-1 leading-relaxed">{r.desc}</p>
              </div>
            </div>
            <div className="mt-auto flex gap-2">
              <button onClick={() => navigate(`/staff/reports/${r.id}`)} className="btn-primary flex-1 justify-center min-h-[40px]">Xem báo cáo</button>
              <button onClick={() => exportXlsx(r.id)} disabled={busy === r.id} aria-label={`Xuất Excel: ${r.title}`} title="Xuất Excel" className="btn-secondary min-h-[40px] gap-1.5">
                <DownloadOutlined aria-hidden="true" /> {busy === r.id ? 'Đang xuất...' : 'Excel'}
              </button>
            </div>
          </div>
        ))}
      </div>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
