import { ReadOutlined, SafetyCertificateOutlined, SolutionOutlined, UserOutlined } from '@ant-design/icons'
import type { ReactNode } from 'react'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAccounts, getRoles, saveRole } from '../../lib/api'
import { Modal } from '../../components/ui/Modal'
import { Toast } from '../../components/ui/Toast'

interface Role { id: number; name: string; desc: string; status: 'Hoạt động' | 'Tạm khóa' }

const colors = ['bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500']
const icons: Record<string, ReactNode> = { 'Sinh viên': <ReadOutlined />, 'Cán bộ': <SolutionOutlined />, 'Admin': <SafetyCertificateOutlined /> }

export default function AdminRoles() {
  const navigate = useNavigate()
  const [accounts, setAccounts] = useState<any[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [toast, setToast] = useState('')
  const [lockRole, setLockRole] = useState<Role | null>(null)
  useEffect(() => {
    getAccounts().then(setAccounts)
    load()
  }, [])
  const load = () => getRoles().then(setRoles).catch(() => setToast('Không tải được vai trò!'))
  const countUsers = (name: string) => accounts.filter(a => a.role === name).length

  const toggleLock = async () => {
    if (!lockRole) return
    const unlocking = lockRole.status === 'Tạm khóa'
    try {
      await saveRole({ ...lockRole, status: unlocking ? 'Hoạt động' : 'Tạm khóa' })
      setToast(unlocking ? `Đã mở khóa vai trò ${lockRole.name}.` : `Đã khóa vai trò ${lockRole.name}.`)
      setLockRole(null)
      load()
    } catch (e: any) {
      setToast(e?.response?.data?.message || 'Thao tác thất bại!')
    }
  }
  return (
    <div className="page-container">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý vai trò</h1>
          <p className="text-slate-500 text-sm mt-1">Xem vai trò và quản lý người dùng theo từng vai trò</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-4 py-3">Vai trò</th>
                <th className="text-left px-4 py-3 min-w-[220px]">Mô tả</th>
                <th className="text-center px-4 py-3">Người dùng</th>
                <th className="text-center px-4 py-3">Trạng thái</th>
                <th className="text-right px-4 py-3 w-32">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {roles.map(r => (
                <tr key={r.id} className="table-row">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 ${colors[r.id % colors.length]} rounded-lg flex items-center justify-center text-white text-lg shrink-0`} aria-hidden="true">{icons[r.name] ?? <UserOutlined />}</div>
                      <span className="font-medium text-slate-800">{r.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 min-w-[220px] max-w-xs">{r.desc}</td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-700">{countUsers(r.name).toLocaleString()}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge border ${r.status === 'Hoạt động' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => navigate(`/admin/roles/${r.id}/permissions`)}
                        aria-label={`Người dùng vai trò ${r.name}`}
                        title="Người dùng"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                      </button>
                      {r.name !== 'Admin' && (
                        <button
                          onClick={() => setLockRole(r)}
                          aria-label={`${r.status === 'Tạm khóa' ? 'Mở khóa' : 'Khóa'} ${r.name}`}
                          title={r.status === 'Tạm khóa' ? 'Mở khóa' : 'Khóa'}
                          className={`w-9 h-9 inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${r.status === 'Tạm khóa' ? 'text-emerald-600 hover:bg-emerald-50' : 'text-slate-500 hover:bg-red-50 hover:text-red-600'}`}
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="4" y="11" width="16" height="10" rx="2" />
                            {r.status === 'Tạm khóa' ? <path d="M8 11V7a4 4 0 0 1 7.5-2" /> : <path d="M8 11V7a4 4 0 0 1 8 0v4" />}
                          </svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {lockRole && (
        <Modal title={lockRole.status === 'Tạm khóa' ? 'Xác nhận mở khóa vai trò' : 'Xác nhận khóa vai trò'} onClose={() => setLockRole(null)}>
          <p className="text-sm text-slate-600">
            {lockRole.status === 'Tạm khóa'
              ? <>Bạn có chắc chắn muốn <strong>mở khóa</strong> vai trò <strong>{lockRole.name}</strong>? Người dùng thuộc vai trò này sẽ đăng nhập và sử dụng được trở lại.</>
              : <>Bạn có chắc chắn muốn <strong>khóa</strong> vai trò <strong>{lockRole.name}</strong>? Tất cả người dùng thuộc vai trò này sẽ không đăng nhập và không sử dụng được hệ thống cho đến khi được mở khóa.</>}
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <button onClick={() => setLockRole(null)} className="btn-secondary">Hủy</button>
            <button onClick={toggleLock} className={lockRole.status === 'Tạm khóa' ? 'btn-primary' : 'btn-danger'}>{lockRole.status === 'Tạm khóa' ? 'Mở khóa' : 'Xác nhận khóa'}</button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
