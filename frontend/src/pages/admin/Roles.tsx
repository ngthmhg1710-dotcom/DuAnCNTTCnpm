import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAccounts, getRoles } from '../../lib/api'
import { Toast } from '../../components/ui/Toast'

interface Role { id: number; name: string; desc: string; status: 'Hoạt động' | 'Tạm khóa' }

const colors = ['bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500']

export default function AdminRoles() {
  const navigate = useNavigate()
  const [accounts, setAccounts] = useState<any[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [toast, setToast] = useState('')
  useEffect(() => {
    getAccounts().then(setAccounts)
    load()
  }, [])
  const load = () => getRoles().then(setRoles).catch(() => setToast('Không tải được vai trò!'))
  const countUsers = (name: string) => accounts.filter(a => a.role === name).length

  return (
    <div className="page-container">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Vai trò & Quyền hạn</h1>
          <p className="text-slate-500 text-sm mt-1">Xem vai trò và quản lý người dùng theo từng vai trò</p>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-4 py-3">Vai trò</th>
                <th className="text-left px-4 py-3">Mô tả</th>
                <th className="text-center px-4 py-3">Người dùng</th>
                <th className="text-center px-4 py-3">Trạng thái</th>
                <th className="text-right px-4 py-3 w-64">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {roles.map(r => (
                <tr key={r.id} className="table-row">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 ${colors[r.id % colors.length]} rounded-lg flex items-center justify-center text-white font-bold shrink-0`}>{r.name[0]}</div>
                      <span className="font-medium text-slate-800">{r.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 max-w-xs">{r.desc}</td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-700">{countUsers(r.name).toLocaleString()}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge border ${r.status === 'Hoạt động' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => navigate(`/admin/roles/${r.id}/permissions`)} className="btn-secondary text-xs">Người dùng</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
