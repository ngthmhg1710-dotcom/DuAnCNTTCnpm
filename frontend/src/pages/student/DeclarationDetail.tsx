import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { CheckOutlined, CloseOutlined, ExclamationOutlined } from '@ant-design/icons'
import Evidence from '../../components/ui/Evidence'
import { deleteDeclaration, getDeclaration, updateDeclaration, type DeclarationRow } from '../../lib/api'
import { Modal } from '../../components/ui/Modal'
import { Toast } from '../../components/ui/Toast'
import { statusBadge } from '../../components/ui/Badge'
import { BackLink, DetailList, PageHeader, Section, StateCard } from '../../components/ui/PageParts'

type Step = { label: string; note?: string; state: 'done' | 'warn' | 'bad' | 'todo'; time?: string }

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

// Dòng thời gian suy ra từ dữ liệu thật của khai báo (ngày gửi, người xử lý, kết quả, ghi chú). Hệ thống chưa lưu giờ từng bước nên chỉ hiện ngày gửi.
function buildSteps(d: DeclarationRow): Step[] {
  if (d.status === 'Nháp') return [{ label: 'Bản nháp, chưa gửi cho cán bộ', state: 'todo', note: 'Gửi khai báo để cán bộ bắt đầu xử lý.' }]
  const handled = !!d.handler && d.handler !== '—'
  const steps: Step[] = [
    { label: 'Sinh viên gửi khai báo', state: 'done', time: fmtDate(d.submittedDate) },
    { label: 'Cán bộ tiếp nhận', state: handled ? 'done' : 'todo', note: handled ? `${d.handler} đã tiếp nhận` : 'Đang chờ cán bộ tiếp nhận' },
  ]
  if (d.status === 'Đã xác minh') steps.push({ label: 'Đã xác minh', state: 'done', note: d.reviewNote ?? undefined })
  else if (d.status === 'Từ chối') steps.push({ label: 'Bị từ chối', state: 'bad', note: d.reviewNote ?? undefined })
  else if (d.status === 'Cần bổ sung') steps.push({ label: 'Yêu cầu bổ sung', state: 'warn', note: d.reviewNote ?? undefined })
  else steps.push({ label: 'Kết quả xác minh', state: 'todo', note: 'Chưa có kết quả' })
  return steps
}

const DOT: Record<Step['state'], string> = {
  done: 'bg-blue-600 text-white',
  warn: 'bg-amber-500 text-white',
  bad: 'bg-red-600 text-white',
  todo: 'bg-slate-200 text-slate-500',
}

export default function DeclarationDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [decl, setDecl] = useState<DeclarationRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (id) {
      setLoading(true)
      getDeclaration(id)
        .then(setDecl)
        .catch(() => setDecl(null))
        .finally(() => setLoading(false))
    }
  }, [id])

  if (loading || !decl) {
    return (
      <div className="page-container max-w-4xl">
        <BackLink />
        <StateCard text={loading ? 'Đang tải chi tiết khai báo...' : 'Không tìm thấy khai báo.'} />
      </div>
    )
  }

  const steps = buildSteps(decl)
  const draft = decl.status === 'Nháp'

  // Gửi bản nháp đi: dùng lại dữ liệu đã lưu.
  const submitDraft = async () => {
    setBusy(true)
    try {
      const updated = await updateDeclaration(decl.code, {
        ...(decl.external ? { external: { name: decl.activity, unit: decl.unit, type: decl.type, startDate: decl.startDate ?? '', location: decl.location } } : { activityId: decl.activityId }),
        content: decl.content, description: decl.description, files: decl.files, submit: true,
      })
      setDecl(updated)
      setToast('Khai báo đã được gửi thành công!')
    } catch (e: any) {
      setToast(e?.message || 'Không gửi được khai báo.')
    } finally {
      setBusy(false)
    }
  }
  const removeDraft = async () => {
    setBusy(true)
    try {
      await deleteDeclaration(decl.code)
      navigate('/student/declarations', { replace: true })
    } catch (e: any) {
      setToast(e?.response?.data?.message?.toString() || 'Không xóa được bản nháp.')
      setBusy(false)
      setConfirmDel(false)
    }
  }
  const needMore = decl.status === 'Cần bổ sung'
  const rejected = decl.status === 'Từ chối'

  return (
    <div className="page-container max-w-4xl">
      <BackLink />
      <PageHeader
        eyebrow={decl.code}
        title={decl.activity}
        action={needMore ? <button onClick={() => navigate('/student/declarations/create')} className="btn-primary">Bổ sung thông tin</button> : undefined}
      >
        {statusBadge(decl.status)}
      </PageHeader>

      {draft && (
        <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1 text-sm text-blue-900">
            <strong>Đây là bản nháp.</strong> Khai báo chưa được gửi cho cán bộ nên chưa được xác minh. Bạn có thể chỉnh sửa tiếp hoặc gửi đi.
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigate(`/student/declarations/${decl.code}/edit`)} className="btn-secondary" disabled={busy}>Tiếp tục chỉnh sửa</button>
            <button onClick={submitDraft} className="btn-primary" disabled={busy}>{busy ? 'Đang gửi...' : 'Gửi khai báo'}</button>
            <button onClick={() => setConfirmDel(true)} className="btn-secondary text-red-600 border-red-200 hover:bg-red-50" disabled={busy}>Xóa nháp</button>
          </div>
        </div>
      )}

      {(needMore || rejected) && decl.reviewNote && (
        <div role="alert" className={`mb-5 rounded-xl border p-4 text-sm ${rejected ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
          <strong>{rejected ? 'Lý do từ chối:' : 'Cán bộ yêu cầu bổ sung:'}</strong> {decl.reviewNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Section title="Thông tin hoạt động">
            <DetailList items={[
              ['Đơn vị tổ chức', decl.unit],
              ['Loại hoạt động', decl.type ?? '—'],
              ['Ngày tham gia', decl.startDate ?? '—'],
              ['Địa điểm', decl.location ?? '—'],
              ['Ngày gửi', fmtDate(decl.submittedDate)],
              ['Người xử lý', decl.handler ?? '—'],
            ]} />
            {(decl.content || decl.description) && (
              <div className="mt-4 pt-4 border-t border-slate-100 space-y-3 text-sm">
                {decl.content && <div><div className="text-xs font-medium text-slate-500">Nội dung</div><p className="text-slate-800 mt-0.5 whitespace-pre-line">{decl.content}</p></div>}
                {decl.description && <div><div className="text-xs font-medium text-slate-500">Mô tả thêm</div><p className="text-slate-800 mt-0.5 whitespace-pre-line">{decl.description}</p></div>}
              </div>
            )}
          </Section>

          <Section title="Minh chứng">
            <Evidence files={decl.files} />
          </Section>
        </div>

        <Section title="Tiến trình xử lý" className="self-start">
          <ol>
            {steps.map((t, i) => (
              <li key={t.label} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${DOT[t.state]}`} aria-hidden="true">
                    {t.state === 'done' ? <CheckOutlined /> : t.state === 'warn' ? <ExclamationOutlined /> : t.state === 'bad' ? <CloseOutlined /> : i + 1}
                  </span>
                  {i < steps.length - 1 && <span className="w-px flex-1 bg-slate-200 my-1 min-h-[20px]" />}
                </div>
                <div className="pb-4 min-w-0">
                  <div className={`text-sm font-semibold ${t.state === 'todo' ? 'text-slate-500' : 'text-slate-800'}`}>{t.label}</div>
                  {t.time && <div className="text-xs text-slate-500">{t.time}</div>}
                  {t.note && <div className="text-sm text-slate-600 mt-0.5">{t.note}</div>}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      </div>
      {confirmDel && (
        <Modal title="Xóa bản nháp" onClose={() => setConfirmDel(false)}>
          <p className="text-slate-600 text-sm mb-4">Bạn có chắc chắn muốn xóa bản nháp <strong>{decl.code}</strong> không? Thao tác này không thể hoàn tác.</p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setConfirmDel(false)} disabled={busy} className="btn-secondary">Giữ lại</button>
            <button onClick={removeDraft} disabled={busy} className="btn-danger">{busy ? 'Đang xóa...' : 'Xóa bản nháp'}</button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
