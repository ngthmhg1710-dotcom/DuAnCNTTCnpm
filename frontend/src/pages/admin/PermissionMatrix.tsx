import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getAccounts, getRoles, saveAccount, deleteAccount, importStudentsFile } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { Toast } from '../../components/ui/Toast'
import ImportResult, { type ImportResultData } from '../../components/ui/ImportResult'

// ponytail: custom roles have no backend role enum yet, so only the 3 built-in roles can hold users
const roleEnum: Record<string, string> = { 'Sinh viên': 'STUDENT', 'Cán bộ': 'STAFF', 'Admin': 'ADMIN' }
const empty = { id: 0, username: '', name: '', email: '', password: '', status: 'ACTIVE' }
const iconBtn = 'w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-blue-600'
const lab = 'block text-sm font-medium text-slate-700 mb-1'

export default function AdminPermissionMatrix() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [roleName, setRoleName] = useState('')
  const [list, setList] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<typeof empty | null>(null)
  const [toast, setToast] = useState('')
  const [lockAcc, setLockAcc] = useState<any | null>(null)
  const [imported, setImported] = useState<ImportResultData | null>(null)

  const load = () => getAccounts().then(setList)
  useEffect(() => {
    load()
    getRoles().then(rs => setRoleName(rs.find((r: any) => r.id === Number(id))?.name ?? ''))
  }, [id])

  const role = roleEnum[roleName]
  const rows = list
    .filter(a => a.role === roleName)
    .filter(a => `${a.username} ${a.name} ${a.email}`.toLowerCase().includes(search.toLowerCase()))
  const err = (e: any) => setToast(e?.response?.data?.message || 'Thao tác thất bại!')

  const save = async () => {
    if (!editing) return
    try {
      await saveAccount({ ...editing, id: editing.id || undefined, role, password: editing.password || undefined })
      setToast(editing.id ? 'Đã cập nhật tài khoản!' : 'Đã thêm tài khoản!')
      setEditing(null)
      load()
    } catch (e) { err(e) }
  }
  const toggleLock = async () => {
    if (!lockAcc) return
    const unlocking = lockAcc.status === 'Khóa'
    try {
      await saveAccount({ id: lockAcc.id, name: lockAcc.name, email: lockAcc.email, status: unlocking ? 'ACTIVE' : 'INACTIVE' })
      setToast(unlocking ? 'Đã mở khóa tài khoản!' : 'Đã khóa tài khoản!')
      setLockAcc(null)
      load()
    } catch (e) { err(e) }
  }
  const remove = async (a: any) => {
    if (!confirm(`Xóa tài khoản ${a.email}?`)) return
    try { await deleteAccount(a.id); setToast('Đã xóa tài khoản!'); load() } catch (e) { err(e) }
  }

  return (
    <div className="page-container">
      <button onClick={() => navigate(-1)} className="text-slate-400 text-sm hover:text-slate-600 mb-5 flex items-center gap-1">← Quay lại</button>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Người dùng vai trò: {roleName}</h1>
          <p className="text-slate-500 text-sm mt-1">Thêm người dùng bằng email, người đó sẽ có quyền của vai trò này</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          {role === 'STUDENT' && (
            <>
              <a href="/mau-import-sinh-vien.csv" download className="btn-secondary">Tải file mẫu</a>
              <label className="btn-primary cursor-pointer">
                Import CSV
                <input type="file" accept=".csv" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setImported(await importStudentsFile(f)); load() } }} />
              </label>
            </>
          )}
          <button disabled={!role} onClick={() => setEditing(empty)} className="btn-primary disabled:opacity-50">+ Thêm người dùng</button>
        </div>
      </div>

      {roleName && !role && <div className="card p-4 mb-5 text-sm text-slate-500">Vai trò tùy chỉnh chưa gán được người dùng.</div>}

      <div className="card mb-5 p-4">
        <input className="input w-full sm:max-w-xs" placeholder="Tìm theo tên, email..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="table-header">
                <th className="text-left px-4 py-3">{role === 'STUDENT' ? 'MSSV' : 'Username'}</th>
                <th className="text-left px-4 py-3">Họ tên</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Trạng thái</th>
                <th className="text-right px-4 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rows.map(a => (
                <tr key={a.id} className="table-row">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">{a.username}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{a.name}</td>
                  <td className="px-4 py-3 text-slate-600">{a.email}</td>
                  <td className="px-4 py-3">{statusBadge(a.status)}</td>
                  <td className="px-4 py-3"><div className="flex justify-end gap-1">
                    <button onClick={() => setEditing({ ...empty, ...a, password: '', status: a.status === 'Khóa' ? 'INACTIVE' : 'ACTIVE' })} aria-label={`Sửa ${a.name}`} title="Sửa" className={iconBtn}>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                    </button>
                    {role === 'STUDENT'
                      ? (
                        <button onClick={() => setLockAcc(a)} aria-label={`${a.status === 'Khóa' ? 'Mở khóa' : 'Khóa'} ${a.name}`} title={a.status === 'Khóa' ? 'Mở khóa' : 'Khóa'} className={`${iconBtn} ${a.status === 'Khóa' ? '!text-emerald-600 hover:!bg-emerald-50' : 'hover:!bg-red-50 hover:text-red-600'}`}>
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="4" y="11" width="16" height="10" rx="2" />
                            {a.status === 'Khóa' ? <path d="M8 11V7a4 4 0 0 1 7.5-2" /> : <path d="M8 11V7a4 4 0 0 1 8 0v4" />}
                          </svg>
                        </button>
                      )
                      : (
                        <button onClick={() => remove(a)} aria-label={`Xóa ${a.name}`} title="Xóa" className={`${iconBtn} hover:!bg-red-50 hover:text-red-600`}>
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                        </button>
                      )}
                  </div></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="text-center py-10 text-slate-500">Chưa có người dùng</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <Modal title={editing.id ? 'Sửa người dùng' : 'Thêm người dùng'} onClose={() => setEditing(null)}>
          <div className="space-y-1.5">
            <label className={lab}>Email</label>
            <input autoFocus type="email" className="input w-full" value={editing.email} onChange={e => setEditing({ ...editing, email: e.target.value })} />
            {(!!editing.id || role !== 'STUDENT') && (
              <>
                <label className={lab}>Họ tên</label>
                <input className="input w-full" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
              </>
            )}
            {(!!editing.id || role !== 'STUDENT') && (
              <>
              <label className={lab}>{role === 'STUDENT' ? 'MSSV' : 'Username'}</label>
              <input disabled={!!editing.id} className="input w-full" value={editing.username} onChange={e => setEditing({ ...editing, username: e.target.value })} />
              <label className={lab}>{editing.id ? 'Mật khẩu mới (bỏ trống nếu không đổi)' : 'Mật khẩu'}</label>
              <input type="password" autoComplete="new-password" className="input w-full" value={editing.password} onChange={e => setEditing({ ...editing, password: e.target.value })} />
              </>
            )}
            {!!editing.id && (
              <>
                <label className={lab}>Trạng thái</label>
                <select className="input w-full" value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="INACTIVE">Khóa</option>
                </select>
              </>
            )}
            <div className="flex justify-end gap-2 pt-4">
              <button onClick={() => setEditing(null)} className="btn-secondary">Hủy</button>
              <button onClick={save} className="btn-primary">Lưu</button>
            </div>
          </div>
        </Modal>
      )}
      {imported && <ImportResult result={imported} onClose={() => setImported(null)} />}
      {lockAcc && (
        <Modal title={lockAcc.status === 'Khóa' ? 'Xác nhận mở khóa tài khoản' : 'Xác nhận khóa tài khoản'} onClose={() => setLockAcc(null)}>
          <p className="text-sm text-slate-600">
            {lockAcc.status === 'Khóa'
              ? <>Bạn có chắc chắn muốn <strong>mở khóa</strong> tài khoản <strong>{lockAcc.username}</strong>?</>
              : <>Bạn có chắc chắn muốn <strong>khóa</strong> tài khoản <strong>{lockAcc.username}</strong>? Người dùng sẽ không thể đăng nhập cho đến khi được mở khóa.</>}
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <button onClick={() => setLockAcc(null)} className="btn-secondary">Hủy</button>
            <button onClick={toggleLock} className={lockAcc.status === 'Khóa' ? 'btn-primary' : 'btn-danger'}>{lockAcc.status === 'Khóa' ? 'Mở khóa' : 'Xác nhận khóa'}</button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
