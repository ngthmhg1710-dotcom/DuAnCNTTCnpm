import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getAccounts, getLoginHistory } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'

export default function AdminAccountDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [account, setAccount] = useState<any>(null)
  const [logins, setLogins] = useState<{ id: number; time: string; detail: string | null }[] | null>(null)

  useEffect(() => {
    getAccounts().then(list => {
      const found = list.find((x: any) => String(x.id) === String(id)) || list[0]
      setAccount(found)
    })
    getLoginHistory(id!).then(setLogins).catch(() => setLogins([]))
  }, [id])

  if (!account) return <div className="p-8 text-center text-slate-500">Đang tải thông tin tài khoản...</div>

  const a = account

  return (
    <div className="page-container max-w-3xl">
      <button onClick={() => navigate(-1)} className="text-slate-400 text-sm hover:text-slate-600 mb-5 flex items-center gap-1">← Quay lại</button>

      <div className="card p-5 mb-5 flex gap-4">
        <div className="w-14 h-14 rounded-lg bg-purple-600 flex items-center justify-center text-white text-xl font-bold shrink-0">
          {a.name.split(' ').map((w: string) => w[0]).slice(-2).join('')}
        </div>
        <div>
          <div className="text-xl font-bold text-slate-800">{a.name}</div>
          <div className="text-slate-500 text-sm">{a.username} · {a.email}</div>
          <div className="flex gap-2 mt-2">{statusBadge(a.status)}<span className="badge bg-purple-50 text-purple-700 border border-purple-200">{a.role}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <div className="card p-5">
          <h2 className="font-semibold text-sm text-slate-700 mb-4">Thông tin tài khoản</h2>
          <dl className="space-y-3 text-sm">
            {[['Username', a.username], ['Họ tên', a.name], ['Email', a.email], ['Vai trò', a.role], ['Trạng thái', a.status], ['Ngày tạo', a.created], ['Đăng nhập cuối', a.lastLogin]].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-slate-800 font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold text-sm text-slate-700 mb-4">Lịch sử đăng nhập</h2>
          <div className="space-y-2 text-sm">
            {logins === null && <div className="text-xs text-slate-400">Đang tải...</div>}
            {logins?.length === 0 && <div className="text-xs text-slate-400">Chưa có lịch sử đăng nhập.</div>}
            {logins?.map(l => {
              const [, ...info] = (l.detail ?? '').split(' · ') // "tên đăng nhập · IP x · trình duyệt" (bản ghi cũ chỉ có tên đăng nhập)
              return (
                <div key={l.id} className="bg-slate-50 rounded-lg px-3 py-2 text-xs">
                  <div className="text-slate-700 font-medium">{new Date(l.time).toLocaleString('vi-VN')}</div>
                  {info.length > 0 && <div className="text-slate-500">{info.join(' · ').replace('IP ', '')}</div>}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
