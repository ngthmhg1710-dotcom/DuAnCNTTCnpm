import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlusOutlined } from '@ant-design/icons'
import { getDeclarations, type DeclarationRow } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import IconButton from '../../components/ui/IconButton'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { PageHeader, StateCard } from '../../components/ui/PageParts'

export default function StudentDeclarations() {
  const navigate = useNavigate()
  const [declarations, setDeclarations] = useState<DeclarationRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    getDeclarations()
      .then(data => setDeclarations(data || []))
      .catch(() => setDeclarations([]))
      .finally(() => setLoading(false))
  }, [])

  const create = () => navigate('/student/declarations/create')
  const open = (code: string) => navigate(`/student/declarations/${code}`)

  return (
    <div className="page-container">
      <PageHeader
        title="Khai báo hoạt động"
        subtitle="Quản lý các khai báo hoạt động ngoài nhà trường và theo dõi kết quả xác minh."
        action={<button onClick={create} className="btn-primary"><PlusOutlined aria-hidden="true" /> Khai báo hoạt động</button>}
      />

      {loading ? (
        <StateCard text="Đang tải..." />
      ) : declarations.length === 0 ? (
        <div className="card"><EmptyState text="Bạn chưa có khai báo nào. Đã tham gia hoạt động mà chưa được ghi nhận? Hãy gửi khai báo kèm minh chứng." actionLabel="Khai báo hoạt động" onAction={create} /></div>
      ) : (
        <>
          {/* Điện thoại: dạng thẻ */}
          <ul className="md:hidden space-y-3">
            {declarations.map(d => (
              <li key={d.code}>
                <button onClick={() => open(d.code)} className={`card w-full p-4 text-left space-y-3 hover:shadow-md ${CLICKABLE}`}>
                  <span className="flex items-start justify-between gap-2">
                    <span>
                      <span className="block font-mono text-xs text-blue-700 font-semibold">{d.code}</span>
                      <span className="block font-semibold text-slate-800 text-sm leading-snug mt-0.5">{d.activity}</span>
                    </span>
                    <span className="shrink-0">{statusBadge(d.status)}</span>
                  </span>
                  <span className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
                    <span><span className="text-slate-500">Đơn vị: </span><span className="font-medium text-slate-800">{d.unit}</span></span>
                    <span><span className="text-slate-500">Ngày gửi: </span><span className="font-medium text-slate-800">{d.submittedDate}</span></span>
                    <span className="col-span-2"><span className="text-slate-500">Người xử lý: </span><span className="font-medium text-slate-800">{d.handler ?? '—'}</span></span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Máy tính: dạng bảng */}
          <div className="hidden md:block card overflow-hidden">
            <div className="table-responsive-wrapper">
              <table className="w-full min-w-[650px] text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="text-left px-4 py-3">Mã khai báo</th>
                    <th className="text-left px-4 py-3">Tên hoạt động</th>
                    <th className="text-left px-4 py-3">Đơn vị tổ chức</th>
                    <th className="text-left px-4 py-3">Ngày gửi</th>
                    <th className="text-left px-4 py-3">Trạng thái</th>
                    <th className="text-left px-4 py-3">Người xử lý</th>
                    <th className="text-right px-4 py-3">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {declarations.map(d => (
                    <tr key={d.code} className="table-row">
                      <td className="px-4 py-3 font-mono text-xs text-blue-700 font-semibold">{d.code}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        <button onClick={() => open(d.code)} className={`text-left hover:text-blue-700 hover:underline rounded ${CLICKABLE}`}>{d.activity}</button>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{d.unit}</td>
                      <td className="px-4 py-3 text-slate-600">{d.submittedDate}</td>
                      <td className="px-4 py-3">{statusBadge(d.status)}</td>
                      <td className="px-4 py-3 text-slate-600">{d.handler ?? '—'}</td>
                      <td className="px-4 py-3"><div className="flex justify-end"><IconButton icon="view" label="Xem chi tiết" onClick={() => open(d.code)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
