import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { CLICKABLE, EmptyState } from './DashboardParts'

// Các mảnh giao diện dùng chung cho các trang của sinh viên (và dùng lại được ở nơi khác).

export function BackLink({ to }: { to?: string }) {
  const navigate = useNavigate()
  return (
    <button onClick={() => (to ? navigate(to) : navigate(-1))} className={`inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 rounded ${CLICKABLE}`}>
      <ArrowLeftOutlined className="text-xs" aria-hidden="true" /> Quay lại
    </button>
  )
}

// Tiêu đề trang: tên, mô tả, nút hành động bên phải; children (nếu có) nằm dưới mô tả, ví dụ các chip trạng thái.
export function PageHeader({ title, subtitle, eyebrow, action, children }: { title: string; subtitle?: ReactNode; eyebrow?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
      <div className="min-w-0">
        {eyebrow && <div className="text-xs font-mono font-semibold text-slate-500 mb-1">{eyebrow}</div>}
        <h1 className="text-2xl font-bold text-slate-800 leading-snug">{title}</h1>
        {subtitle && <p className="text-sm text-slate-600 mt-1">{subtitle}</p>}
        {children && <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 self-start shrink-0">{action}</div>}
    </header>
  )
}

const TONES = {
  blue: 'bg-blue-50 text-blue-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
  violet: 'bg-violet-50 text-violet-700',
  slate: 'bg-slate-100 text-slate-700',
}
export function Chip({ tone = 'slate', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${TONES[tone]}`}>{children}</span>
}

// Cặp "nhãn: giá trị" xếp lưới, dùng cho phần thông tin chi tiết.
export function DetailList({ items, className = '' }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={`grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm ${className}`}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">{k}</dt>
          <dd className="text-slate-800 font-medium mt-0.5 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

// Khối có tiêu đề nhỏ phía trên (dùng cho các phần của trang chi tiết).
export function Section({ title, hint, action, children, className = '' }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

// Khung thông báo trạng thái của cả trang: đang tải, không tìm thấy, lỗi.
export function StateCard({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction?: () => void }) {
  return <div className="card"><EmptyState text={text} actionLabel={actionLabel} onAction={onAction} /></div>
}
