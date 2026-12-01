import type { ReactNode } from 'react'
import { CalendarOutlined, RightOutlined } from '@ant-design/icons'

// Các mảnh giao diện dùng chung cho dashboard của sinh viên, cán bộ và admin để ba trang đồng nhất.

// Mọi chỗ bấm được: con trỏ tay, chuyển màu mượt 150ms, viền focus rõ khi dùng bàn phím.
export const CLICKABLE = 'cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'

export const greetingByHour = (hour = new Date().getHours()) =>
  hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'

export function EmptyState({ text, actionLabel, onAction }: { text: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 min-h-[120px] py-6 text-sm text-slate-500 text-center px-4">
      <span>{text}</span>
      {actionLabel && onAction && <button onClick={onAction} className="btn-secondary text-sm">{actionLabel}</button>}
    </div>
  )
}

export function DashboardHeader({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  const now = new Date()
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{eyebrow}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mt-1">{title}</h1>
        <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <CalendarOutlined className="text-lg text-blue-600" aria-hidden="true" />
        <div className="leading-tight">
          <div className="text-xs text-slate-500 capitalize">{now.toLocaleDateString('vi-VN', { weekday: 'long' })}</div>
          <div className="text-sm font-semibold text-slate-800">{now.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
      </div>
    </header>
  )
}

// Tiêu đề của một khối: tên, dòng giải thích và (tùy chọn) nút "Xem tất cả" bên phải.
export function PanelHeading({ title, hint, actionLabel, onAction }: { title: string; hint?: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-3">
      <div>
        <h2 className="text-base font-semibold text-slate-800">{title}</h2>
        {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      </div>
      {actionLabel && onAction && (
        <button onClick={onAction} className={`text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap rounded ${CLICKABLE}`}>
          {actionLabel} <RightOutlined className="text-xs" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

// Ô số liệu có biểu tượng màu; bấm được khi có onClick.
export function StatCard({ icon, tone, label, value, hint, onClick }: { icon: ReactNode; tone: string; label: string; value: ReactNode; hint: string; onClick?: () => void }) {
  const body = (
    <>
      <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0 ${tone}`} aria-hidden="true">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm text-slate-600">{label}</span>
        <span className="block text-2xl font-bold text-slate-800 leading-tight mt-0.5">{value}</span>
        <span className="block text-xs text-slate-500 mt-0.5">{hint}</span>
      </span>
    </>
  )
  return onClick
    ? <button onClick={onClick} className={`card p-4 text-left flex items-start gap-3 hover:shadow-md hover:border-slate-300 ${CLICKABLE}`}>{body}</button>
    : <div className="card p-4 flex items-start gap-3">{body}</div>
}
