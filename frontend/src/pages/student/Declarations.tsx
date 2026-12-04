import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlusOutlined } from '@ant-design/icons'
import { deleteDeclaration, getDeclarations, type DeclarationRow } from '../../lib/api'
import { Modal } from '../../components/ui/Modal'
import { Toast } from '../../components/ui/Toast'
import { statusBadge } from '../../components/ui/Badge'
import IconButton from '../../components/ui/IconButton'
import { CLICKABLE, EmptyState } from '../../components/ui/DashboardParts'
import { PageHeader, StateCard } from '../../components/ui/PageParts'
import { usePaged } from '../../components/ui/Pagination'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

export default function StudentDeclarations() {
  const navigate = useNavigate()
  const [declarations, setDeclarations] = useState<DeclarationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [toDelete, setToDelete] = useState<DeclarationRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    setLoading(true)
    getDeclarations()
      .then(data => setDeclarations(data || []))
      .catch(() => setDeclarations([]))
      .finally(() => setLoading(false))
  }, [])

  const confirmDelete = async () => {
    if (!toDelete) return
    setBusy(true)
    try {
      await deleteDeclaration(toDelete.code)
      setDeclarations(prev => prev.filter(d => d.code !== toDelete.code))
      setToast('Đã xóa bản nháp.')
    } catch (e: any) {
      setToast(e?.response?.data?.message?.toString() || 'Không xóa được bản nháp.')
    } finally {
      setBusy(false)
      setToDelete(null)
    }
  }

  const create = () => navigate('/student/declarations/create')
  const open = (code: string) => navigate(`/student/declarations/${code}`)
  const { rows: pageRows, pager } = usePaged(declarations, '')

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
            {pageRows.map(d => (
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
                    <span><span className="text-slate-500">Ngày gửi: </span><span className="font-medium text-slate-800">{fmtDate(d.submittedDate)}</span></span>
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
                  {pageRows.map(d => (
                    <tr key={d.code} className="table-row">
                      <td className="px-4 py-3 font-mono text-xs text-blue-700 font-semibold">{d.code}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        <button onClick={() => open(d.code)} className={`text-left hover:text-blue-700 hover:underline rounded ${CLICKABLE}`}>{d.activity}</button>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{d.unit}</td>
                      <td className="px-4 py-3 text-slate-600">{fmtDate(d.submittedDate)}</td>
                      <td className="px-4 py-3">{statusBadge(d.status)}</td>
                      <td className="px-4 py-3 text-slate-600">{d.handler ?? '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <IconButton icon="view" label="Xem chi tiết" onClick={() => open(d.code)} />
                          {d.status === 'Nháp' && (
                            <>
                              <IconButton icon="edit" label="Tiếp tục chỉnh sửa" onClick={() => navigate(`/student/declarations/${d.code}/edit`)} />
                              <IconButton icon="delete" tone="danger" label="Xóa bản nháp" onClick={() => setToDelete(d)} />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {toDelete && (
        <Modal title="Xóa bản nháp" onClose={() => setToDelete(null)}>
          <p className="text-slate-600 text-sm mb-4">Bạn có chắc chắn muốn xóa bản nháp <strong>{toDelete.code}</strong> ({toDelete.activity}) không? Thao tác này không thể hoàn tác.</p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setToDelete(null)} disabled={busy} className="btn-secondary">Giữ lại</button>
            <button onClick={confirmDelete} disabled={busy} className="btn-danger">{busy ? 'Đang xóa...' : 'Xóa bản nháp'}</button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
      {(declarations).length > 10 && <div className="card mt-4">{pager}</div>}
    </div>
  )
}
