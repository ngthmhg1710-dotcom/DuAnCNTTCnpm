import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { CheckOutlined, CloseOutlined, ExclamationOutlined } from '@ant-design/icons'
import Evidence from '../../components/ui/Evidence'
import { getDeclaration, type DeclarationRow } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { BackLink, DetailList, PageHeader, Section, StateCard } from '../../components/ui/PageParts'

type Step = { label: string; note?: string; state: 'done' | 'warn' | 'bad' | 'todo'; time?: string }

// Dòng thời gian suy ra từ dữ liệu thật của khai báo (ngày gửi, người xử lý, kết quả, ghi chú). Hệ thống chưa lưu giờ từng bước nên chỉ hiện ngày gửi.
function buildSteps(d: DeclarationRow): Step[] {
  const handled = !!d.handler && d.handler !== '—'
  const steps: Step[] = [
    { label: 'Sinh viên gửi khai báo', state: 'done', time: d.submittedDate },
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
              ['Ngày gửi', decl.submittedDate],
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
    </div>
  )
}
