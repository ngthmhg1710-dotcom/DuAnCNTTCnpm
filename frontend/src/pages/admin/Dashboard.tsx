import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileSearchOutlined,
  LockOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { getAccounts, getAuditLogs, getSemesters, type AuditLogItem } from '../../lib/api'
import { actionLabel, fmtTime, formatAuditDetail } from './AuditLogs'
import { CLICKABLE, DashboardHeader, EmptyState, PanelHeading, StatCard, greetingByHour } from '../../components/ui/DashboardParts'

// Màu theo vai trò (kèm số và tên bằng chữ nên không phụ thuộc vào màu đơn thuần).
const ROLES = [
  { name: 'Sinh viên', hex: '#0ea5e9', dot: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700' },
  { name: 'Cán bộ', hex: '#10b981', dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700' },
  { name: 'Admin', hex: '#8b5cf6', dot: 'bg-violet-500', chip: 'bg-violet-50 text-violet-700' },
]

const SHORTCUTS = [
  { title: 'Nhật ký hệ thống', hint: 'Theo dõi các thay đổi và truy cập', to: '/admin/audit-logs', icon: <FileSearchOutlined /> },
  { title: 'Tài khoản người dùng', hint: 'Thêm, sửa, khóa tài khoản', to: '/admin/accounts', icon: <UserOutlined /> },
  { title: 'Quản lý vai trò', hint: 'Xem vai trò và quản lý người dùng theo vai trò', to: '/admin/roles', icon: <SafetyCertificateOutlined /> },
]

const RADIUS = 38
const CIRC = 2 * Math.PI * RADIUS

const initials = (name: string) => name.split(' ').map(w => w[0]).slice(-2).join('').toUpperCase()

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [accounts, setAccounts] = useState<any[]>([])
  const [audit, setAudit] = useState<AuditLogItem[] | null>(null)
  const [semester, setSemester] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getAccounts().then(setAccounts).catch(() => {}).finally(() => setLoading(false))
    getAuditLogs().then(r => setAudit(r.items.slice(0, 5))).catch(() => setAudit([]))
    getSemesters().then(list => { const s = list.find(x => x.isCurrent) ?? list[0]; if (s) setSemester(`${s.name} ${s.year}`) }).catch(() => {})
  }, [])

  const total = accounts.length
  const locked = accounts.filter(a => a.status === 'Khóa').length
  const byRole = ROLES.map(r => ({ ...r, count: accounts.filter(a => a.role === r.name).length }))
  const countOf = (name: string) => byRole.find(r => r.name === name)?.count ?? 0
  const fmt = (n: number) => (loading ? '…' : n.toLocaleString('vi-VN'))
  const pctOf = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  const latest = [...accounts].slice(-5).reverse()
  // Biểu đồ tròn: mỗi vai trò là một cung, độ dài theo tỷ lệ tài khoản.
  let acc = 0
  const slices = byRole.map(r => { const len = total ? (r.count / total) * CIRC : 0; const out = { ...r, len, offset: acc }; acc += len; return out })

  return (
    <div className="page-container student-dashboard">
      <DashboardHeader
        eyebrow={`Hệ thống${semester ? ` · ${semester}` : ''}`}
        title={`${greetingByHour()}, Quản trị viên.`}
        subtitle="Theo dõi tài khoản, cấu hình và hoạt động chung của hệ thống."
      />

      {/* Số liệu chính */}
      <section aria-label="Số liệu chính" className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard icon={<TeamOutlined />} tone="bg-blue-50 text-blue-600" label="Tổng tài khoản" value={fmt(total)} hint="Trong hệ thống" onClick={() => navigate('/admin/accounts')} />
        <StatCard icon={<UserOutlined />} tone="bg-sky-50 text-sky-600" label="Sinh viên" value={fmt(countOf('Sinh viên'))} hint="Tài khoản sinh viên" onClick={() => navigate('/admin/accounts')} />
        <StatCard icon={<SafetyCertificateOutlined />} tone="bg-emerald-50 text-emerald-600" label="Cán bộ và Admin" value={fmt(countOf('Cán bộ') + countOf('Admin'))} hint="Tài khoản quản lý" onClick={() => navigate('/admin/accounts')} />
        <StatCard icon={<LockOutlined />} tone={locked > 0 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'} label="Bị khóa" value={fmt(locked)} hint={locked > 0 ? 'Cần kiểm tra' : 'Không có tài khoản bị khóa'} onClick={() => navigate('/admin/accounts')} />
      </section>

      {/* Phân bố vai trò + truy cập nhanh */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <section className="card p-5 lg:col-span-2">
          <PanelHeading title="Phân bố theo vai trò" hint="Tỷ lệ tài khoản của từng vai trò trong hệ thống." actionLabel="Xem chi tiết" onAction={() => navigate('/admin/roles')} />
          <div className="flex flex-col sm:flex-row sm:items-center gap-8 mt-2">
            <div className="relative w-44 h-44 shrink-0 mx-auto sm:mx-0" role="img" aria-label={byRole.map(r => `${r.name} ${r.count} tài khoản, ${pctOf(r.count)}%`).join('; ')}>
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="#e2e8f0" strokeWidth="14" />
                {slices.map(r => (
                  <circle key={r.name} cx="50" cy="50" r={RADIUS} fill="none" stroke={r.hex} strokeWidth="14"
                    strokeDasharray={`${r.len} ${CIRC - r.len}`} strokeDashoffset={-r.offset} />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
                <span className="text-3xl font-bold text-slate-800">{fmt(total)}</span>
                <span className="text-xs text-slate-500">tài khoản</span>
              </div>
            </div>
            <ul className="flex-1 min-w-0 space-y-3">
              {byRole.map(r => (
                <li key={r.name} className="flex items-center gap-3 rounded-lg bg-slate-50 px-4 py-3">
                  <i className={`inline-block w-3 h-3 rounded-full shrink-0 ${r.dot}`} aria-hidden="true" />
                  <span className="flex-1 text-sm font-medium text-slate-700">{r.name}</span>
                  <span className="text-lg font-bold text-slate-800">{fmt(r.count)}</span>
                  <span className="w-12 text-right text-sm text-slate-500">{loading ? '' : `${pctOf(r.count)}%`}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="card p-5">
          <PanelHeading title="Khu vực quản trị" hint="Truy cập nhanh các mục thường dùng." />
          <ul className="divide-y divide-slate-100">
            {SHORTCUTS.map(s => (
              <li key={s.title}>
                <button onClick={() => navigate(s.to)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                  <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0" aria-hidden="true">{s.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">{s.title}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">{s.hint}</span>
                  </span>
                  <RightOutlined className="text-xs text-slate-400" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Tài khoản mới nhất + nhật ký hệ thống */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="card p-5">
          <PanelHeading title="Tài khoản mới nhất" actionLabel="Xem tất cả" onAction={() => navigate('/admin/accounts')} />
          {latest.length ? (
            <ul className="divide-y divide-slate-100">
              {latest.map(a => {
                const role = ROLES.find(r => r.name === a.role)
                return (
                  <li key={a.id}>
                    <button onClick={() => navigate(`/admin/accounts/${a.id}`)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                      <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0" aria-hidden="true">{initials(a.name)}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-slate-800 truncate">{a.name}</span>
                        <span className="block text-xs text-slate-500 truncate">{a.email}</span>
                      </span>
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${role?.chip ?? 'bg-slate-100 text-slate-600'}`}>{a.role}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : <EmptyState text={loading ? 'Đang tải...' : 'Chưa có dữ liệu tài khoản.'} />}
        </section>

        <section className="card p-5">
          <PanelHeading title="Nhật ký hệ thống" hint="Các thao tác gần đây trên hệ thống." actionLabel="Xem nhật ký" onAction={() => navigate('/admin/audit-logs')} />
          {audit === null ? <EmptyState text="Đang tải..." /> : audit.length ? (
            <ul className="divide-y divide-slate-100">
              {audit.map(item => (
                <li key={item.id}>
                  <button onClick={() => navigate(`/admin/audit-logs/${item.id}`)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${CLICKABLE}`}>
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${item.status === 'Thất bại' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`} aria-hidden="true"><SettingOutlined /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-slate-800 truncate">{item.user} · {actionLabel[item.action] ?? item.action} {item.object}{item.status === 'Thất bại' ? ' (thất bại)' : ''}</span>
                      <span className="block text-xs text-slate-500 mt-0.5">{fmtTime(item.time)}</span>
                      {(item.detail || item.action === 'SET_CURRENT') && <span className="block text-xs text-slate-500 truncate">{formatAuditDetail(item.detail, item.action, item.objectId)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <EmptyState text="Chưa có nhật ký hệ thống." />}
        </section>
      </div>
    </div>
  )
}
