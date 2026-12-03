import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDeclarations, type DeclarationRow } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { usePaged } from '../../components/ui/Pagination'
import { has } from '../../lib/text'

const statusTabs = ['Tất cả', 'Chờ xử lý', 'Cần bổ sung', 'Đã xác minh', 'Từ chối']
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('vi-VN')

export default function StaffVerifications() {
  const navigate = useNavigate()
  const [verifications, setVerifications] = useState<DeclarationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState(0)
  const [search, setSearch] = useState('')

  useEffect(() => {
    getDeclarations().then(setVerifications).finally(() => setLoading(false))
  }, [])

  const countOf = (t: string) => (t === 'Tất cả' ? verifications.length : verifications.filter(v => v.status === t).length)
  const pending = countOf('Chờ xử lý')

  // Mới gửi nằm trên cùng; tìm theo tên, MSSV, mã yêu cầu, hoạt động.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return verifications
      .filter(v => tab === 0 || v.status === statusTabs[tab])
      .filter(v => !q || [v.student, v.mssv, v.code, v.activity].some(x => has(x, q)))
      .sort((a, b) => +new Date(b.submittedDate) - +new Date(a.submittedDate))
  }, [verifications, tab, search])

  const open = (code: string) => navigate(`/staff/verifications/${code}`)
  const { rows: pageRows, pager } = usePaged(filtered, `${tab}|${search}`)

  return (
    <div className="page-container">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-800">Xác minh khai báo</h1>
        <p className="text-slate-500 text-sm mt-1">Quản lý và xử lý các yêu cầu xác minh từ sinh viên</p>
      </div>

      {!loading && pending > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3" role="status">
          <p className="text-sm text-amber-900"><strong>{pending}</strong> khai báo đang chờ bạn xử lý.</p>
          <button type="button" onClick={() => setTab(1)} className="btn-secondary text-sm">Xem ngay</button>
        </div>
      )}

      <div className="card mb-5 p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex overflow-x-auto whitespace-nowrap gap-1.5 flex-1" role="tablist" aria-label="Lọc theo trạng thái">
          {statusTabs.map((t, i) => (
            <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
              className={`shrink-0 min-h-[40px] rounded-lg px-3.5 text-sm font-medium flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${tab === i ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {t}
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab === i ? 'bg-white/25 text-white' : 'bg-white text-slate-500'}`}>{countOf(t)}</span>
            </button>
          ))}
        </div>
        <div className="w-full lg:w-72">
          <input className="input" type="search" placeholder="Tìm tên, MSSV, mã yêu cầu..." aria-label="Tìm khai báo" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-slate-400 text-sm">Đang tải...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-slate-400 text-sm">{search || tab ? 'Không có khai báo phù hợp.' : 'Chưa có khai báo nào.'}</div>
      ) : (
        <>
          {/* Điện thoại: thẻ */}
          <div className="md:hidden space-y-3">
            {pageRows.map(v => (
              <button key={v.code} type="button" onClick={() => open(v.code)} className="card w-full p-4 text-left space-y-2 focus-visible:outline-2 focus-visible:outline-blue-600">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-blue-600">{v.code}</span>
                  {statusBadge(v.status)}
                </div>
                <div className="font-semibold text-slate-800 leading-snug">{v.activity}</div>
                <div className="text-xs text-slate-500">{v.student} · {v.mssv} · {fmtDate(v.submittedDate)}</div>
              </button>
            ))}
          </div>

          {/* Máy tính: bảng, bấm cả dòng để mở */}
          <div className="card overflow-hidden hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="text-left px-4 py-3">Mã yêu cầu</th>
                    <th className="text-left px-4 py-3">Sinh viên</th>
                    <th className="text-left px-4 py-3">Hoạt động</th>
                    <th className="text-left px-4 py-3">Ngày gửi</th>
                    <th className="text-left px-4 py-3">Trạng thái</th>
                    <th className="text-left px-4 py-3">Người xử lý</th>
                    <th className="px-4 py-3"><span className="sr-only">Thao tác</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {pageRows.map(v => (
                    <tr key={v.code} className="table-row cursor-pointer" onClick={() => open(v.code)}>
                      <td className="px-4 py-3 font-mono text-xs text-blue-600 font-semibold whitespace-nowrap">{v.code}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{v.student}</div>
                        <div className="text-slate-500 text-xs">{v.mssv}</div>
                      </td>
                      <td className="px-4 py-3 max-w-[300px]">
                        <span className="line-clamp-2 text-slate-700" title={v.activity}>{v.activity}</span>
                        <span className="block text-xs text-slate-500 truncate">{v.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDate(v.submittedDate)}</td>
                      <td className="px-4 py-3">{statusBadge(v.status)}</td>
                      <td className="px-4 py-3 text-slate-600">{v.handler}</td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={e => { e.stopPropagation(); open(v.code) }} className="btn-secondary text-xs py-1">Xem</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {(filtered).length > 10 && <div className="card mt-4">{pager}</div>}
    </div>
  )
}
