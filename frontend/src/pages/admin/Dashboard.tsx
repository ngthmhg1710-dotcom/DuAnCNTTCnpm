import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarOutlined, RightOutlined, SettingOutlined, TeamOutlined } from '@ant-design/icons'
import { getAccounts, getAuditLogs, type AuditLogItem } from '../../lib/api'
import { actionLabel, fmtTime } from './AuditLogs'

const ROLES = [
  { name: 'Sinh viên', dot: 'bg-sky-500' },
  { name: 'Cán bộ', dot: 'bg-emerald-500' },
  { name: 'Admin', dot: 'bg-violet-500' },
]

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [accounts, setAccounts] = useState<any[]>([])
  const [audit, setAudit] = useState<AuditLogItem[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    fetch('https://worldtimeapi.org/api/timezone/Asia/Ho_Chi_Minh')
      .then(r => r.json())
      .then(d => setNow(new Date(d.datetime)))
      .catch(() => setNow(new Date()))
  }, [])

  useEffect(() => {
    getAccounts().then(setAccounts).catch(() => {}).finally(() => setLoading(false))
    getAuditLogs().then(r => setAudit(r.items.slice(0, 4))).catch(() => setAudit([]))
  }, [])

  const total = accounts.length
  const locked = accounts.filter(a => a.status === 'Khóa').length
  const byRole = ROLES.map(r => ({
    ...r,
    count: accounts.filter(a => a.role === r.name).length,
  }))
  const num = (value?: number) => loading ? '…' : (value ?? 0).toLocaleString('vi-VN')
  const lockedLabel = loading ? '…' : locked.toLocaleString('vi-VN')

  return (
    <div className="page-container student-dashboard">
      <header className="dashboard-welcome mb-5">
        <div>
          <span className="semester-label">Hệ thống · Học kỳ 1/2026–2027</span>
          <h1>Chào buổi sáng, Quản trị viên.</h1>
          <p>Theo dõi tài khoản, cấu hình và hoạt động chung của hệ thống.</p>
        </div>
        <div className="dashboard-date">
          <CalendarOutlined />
          <div>
            <span>{(now ?? new Date()).toLocaleDateString('vi-VN', { weekday: 'long' })}</span>
            <strong>{(now ?? new Date()).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
          </div>
        </div>
      </header>

      <section className="score-panel mb-5">
        <div className="score-main">
          <div className="score-ring">
            <strong>{num(total)}</strong>
          </div>
          <div>
            <p>Tổng tài khoản trong hệ thống</p>
            <h2>{loading ? 'Đang tải' : 'Tài khoản đang hoạt động'}</h2>
            <span className="verified-label">{lockedLabel} tài khoản bị khóa</span>
          </div>
        </div>
        <div className="score-progress">
          <div className="progress-heading">
            <span>Phân bố theo vai trò</span>
            <strong>{total ? '100%' : '0%'}</strong>
          </div>
          <div className="progress-track">
            {byRole.map(r => (
              <div
                key={r.name}
                className={
                  r.name === 'Sinh viên' ? 'role-bar-student' :
                  r.name === 'Cán bộ' ? 'role-bar-staff' : 'role-bar-admin'
                }
                style={{ width: `${total ? (r.count / total) * 100 : 0}%` }}
              />
            ))}
          </div>
          <p>
            {byRole.map(r => (
              <span className="role-progress-label" key={r.name}>
                <i className={r.dot} /> {r.name}: <strong>{loading ? '…' : r.count}</strong>
              </span>
            ))}
          </p>
        </div>
        <button className="score-detail" onClick={() => navigate('/admin/accounts')}>
          Xem chi tiết <RightOutlined />
        </button>
      </section>

      <section className="dashboard-section mb-5">
        <div className="section-heading">
          <div>
            <span>Quản trị</span>
            <h2>Hoạt động quản trị nổi bật</h2>
            <p>Theo dõi các khu vực đang cần quản lý.</p>
          </div>
        </div>

        <div className="featured-grid">
          {[
            ['Nhật ký hệ thống', 'Theo dõi các thay đổi và truy cập', '/admin/audit-logs', 'Đang ghi nhận'],
            ['Tài khoản người dùng', `${total} tài khoản trong hệ thống`, '/admin/accounts', 'Quản lý'],
            ['Vai trò & phân quyền', 'Kiểm tra quyền truy cập', '/admin/roles', 'Cấu hình'],
          ].map(([title, description, route, status]) => (
            <article className="featured-card" key={title}>
              <button className="featured-card-main" onClick={() => navigate(route)}>
                <div className="featured-meta">
                  <span>{status}</span>
                  <span className="open">Quản trị</span>
                </div>
                <h3>{title}</h3>
                <div className="featured-details">
                  <span><TeamOutlined /> {description}</span>
                </div>
              </button>
              <button className="featured-link" onClick={() => navigate(route)}>
                Xem chi tiết <RightOutlined />
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="dashboard-bottom">
        <section className="dashboard-panel">
          <div className="section-heading compact">
            <div><h2>Tài khoản mới nhất</h2></div>
            <button onClick={() => navigate('/admin/accounts')}>Xem tất cả <RightOutlined /></button>
          </div>
          {accounts.length ? accounts.slice(-4).reverse().map((account, index) => (
            <button
              key={account.id}
              className="schedule-row"
              onClick={() => navigate(`/admin/accounts/${account.id}`)}
            >
              <span className="schedule-date"><strong>{index + 1}</strong><small>TK</small></span>
              <span className="schedule-copy">
                <strong>{account.name}</strong>
                <small>{account.email}</small>
              </span>
              <span className="schedule-offset">{account.role}</span>
            </button>
          )) : (
            <div className="dashboard-empty compact-empty">Chưa có dữ liệu tài khoản.</div>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="section-heading compact">
            <div><h2>Audit log</h2></div>
            <button onClick={() => navigate('/admin/audit-logs')}>Xem nhật ký <RightOutlined /></button>
          </div>
          {audit?.map(item => (
            <button className="notice-row" key={item.id} onClick={() => navigate(`/admin/audit-logs/${item.id}`)}>
              <span className="notice-icon"><SettingOutlined /></span>
              <span>
                <strong>{item.user} · {actionLabel[item.action] ?? item.action} {item.object}{item.status === 'Thất bại' ? ' (thất bại)' : ''}</strong>
                <small>{fmtTime(item.time)}</small>
              </span>
            </button>
          ))}
          {audit?.length === 0 && (
            <div className="dashboard-empty compact-empty">Chưa có nhật ký hệ thống.</div>
          )}
        </section>
      </div>
    </div>
  )
}
