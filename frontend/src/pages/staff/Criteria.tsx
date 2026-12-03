import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { statusBadge } from '../../components/ui/Badge'
import { Toast } from '../../components/ui/Toast'
import { Pagination } from '../../components/ui/Pagination'
import { deleteCriteria, getCriteria, getCriteriaSummary, getSemesters, type CriteriaRow, type CriteriaSummary, type Semester } from '../../lib/api'
import { has } from '../../lib/text'

const PER_PAGE = 10
const iconBtn = 'w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-blue-600'

export default function StaffCriteria() {
  const navigate = useNavigate()
  const [items, setItems] = useState<CriteriaRow[]>([])
  const [toast, setToast] = useState('')
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [semesterId, setSemesterId] = useState<number | undefined>()
  const [summary, setSummary] = useState<CriteriaSummary | null>(null)
  const [tab, setTab] = useState<'list' | 'score'>('list')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const load = () => getCriteria().then(setItems).catch(() => setToast('Không tải được danh sách tiêu chí.'))
  useEffect(() => { load(); getSemesters().then(setSemesters).catch(() => {}) }, [])
  useEffect(() => {
    getCriteriaSummary(semesterId).then(setSummary).catch(() => setToast('Không tải được điểm ước tính.'))
  }, [semesterId, items])

  const students = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (summary?.students ?? []).filter(x => !q || has(x.name, q) || has(x.mssv, q))
  }, [summary, search])

  useEffect(() => { setPage(1) }, [search, semesterId])
  const shown = students.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  const remove = async (c: CriteriaRow) => {
    if (!confirm(`Xóa tiêu chí "${c.name}"?`)) return
    try { await deleteCriteria(c.id); setToast('Đã xóa tiêu chí.'); load() }
    catch { setToast('Xóa thất bại.') }
  }

  return (
    <div className="page-container">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý tiêu chí</h1>
          <p className="text-slate-500 text-sm mt-1">Cấu hình tiêu chí hoạt động theo học kỳ</p>
        </div>
        <button onClick={() => navigate('/staff/criteria/create')} className="btn-primary">+ Thêm tiêu chí</button>
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 mb-5" role="tablist" aria-label="Nội dung trang">
        {([['list', 'Danh sách tiêu chí', items.length], ['score', 'Điểm ước tính', summary?.students.length ?? 0]] as const).map(([k, label, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-[40px] rounded-md px-4 text-sm font-semibold flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${tab === k ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            {label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab === k ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>{n}</span>
          </button>
        ))}
      </div>

      {tab === 'list' && <div className="card overflow-hidden">
        <div className="overflow-x-auto">
<table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="table-header">
              <th className="text-left px-4 py-3">Nhóm</th>
              <th className="text-left px-4 py-3">Tiêu chí</th>
              <th className="text-left px-4 py-3">Số hoạt động cần tham gia</th>
              <th className="text-left px-4 py-3">Điểm tối đa</th>
              <th className="text-left px-4 py-3">Hoạt động LQ</th>
              <th className="text-left px-4 py-3">Học kỳ</th>
              <th className="text-left px-4 py-3">Trạng thái</th>
              <th className="text-right px-4 py-3">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {items.map(c => (
              <tr key={c.id} className="table-row">
                <td className="px-4 py-3 text-slate-700 font-medium">{c.group}</td>
                <td className="px-4 py-3 text-slate-700">{c.name}</td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{c.requirement} hoạt động</td>
                <td className="px-4 py-3 text-slate-600">{c.points ?? 0}</td>
                <td className="px-4 py-3 text-slate-600">{c.activities}</td>
                <td className="px-4 py-3 text-slate-600 text-xs">{c.semester}</td>
                <td className="px-4 py-3">{statusBadge(c.status)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => navigate(`/staff/criteria/${c.id}`)} aria-label={`Xem chi tiết ${c.name}`} title="Xem chi tiết" className={iconBtn}>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
                    </button>
                    <button onClick={() => navigate(`/staff/criteria/${c.id}/edit`)} aria-label={`Sửa ${c.name}`} title="Sửa" className={iconBtn}>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                    </button>
                    <button onClick={() => remove(c)} aria-label={`Xóa ${c.name}`} title="Xóa" className={`${iconBtn} hover:!bg-red-50 hover:text-red-600`}>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={8} className="text-center py-10 text-slate-500">Chưa có tiêu chí nào. Bấm "+ Thêm tiêu chí" để bắt đầu.</td></tr>
            )}
          </tbody>
        </table>
</div>
      </div>}

      {tab === 'score' && <>
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">
          <span className="font-semibold shrink-0">Lưu ý:</span>
          <span>Điểm dự trù để tham khảo, tính từ hoạt động đã tham gia và cấu hình tiêu chí. Không phải điểm rèn luyện chính thức.</span>
        </div>

        <div className="card mb-4 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <select className="select w-full" aria-label="Chọn học kỳ" value={semesterId ?? summary?.semester?.id ?? ''}
            onChange={e => setSemesterId(Number(e.target.value) || undefined)}>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}{s.isCurrent ? ' (hiện tại)' : ''}</option>)}
          </select>
          <div className="sm:col-span-2">
            <input className="input" type="search" placeholder="Tìm theo tên, MSSV..." aria-label="Tìm sinh viên" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="table-header">
                  <th className="text-left px-4 py-3">Sinh viên</th>
                  <th className="text-left px-4 py-3">Lớp</th>
                  <th className="text-right px-4 py-3">HĐ đã tham gia</th>
                  {summary?.criteria.map(c => <th key={c.id} className="text-right px-4 py-3" title={c.name}>{c.group} <span className="font-normal text-slate-400">/{c.points}</span></th>)}
                  <th className="text-left px-4 py-3 min-w-[160px]">Tổng ước tính</th>
                  <th className="text-left px-4 py-3">Xếp loại dự kiến</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {shown.map(s => {
                  const pct = summary && summary.maxTotal ? Math.min(Math.round((s.estimated / summary.maxTotal) * 100), 100) : 0
                  return (
                    <tr key={s.id} className="table-row">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{s.name}</div>
                        <div className="font-mono text-xs text-slate-500">{s.mssv}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{s.className ?? '—'}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{s.attended}</td>
                      {s.byCriteria.map((p, i) => <td key={i} className="px-4 py-3 text-right text-slate-600">{p}</td>)}
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800">{s.estimated}<span className="font-normal text-slate-400">/{summary?.maxTotal}</span></div>
                        <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.name}: ${pct}%`}>
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-4 py-3">{statusBadge(s.rank)}</td>
                    </tr>
                  )
                })}
                {summary && summary.semester && students.length === 0 && (
                  <tr><td colSpan={5 + summary.criteria.length} className="text-center py-10 text-slate-500">{search ? 'Không có sinh viên phù hợp.' : 'Chưa có sinh viên'}</td></tr>
                )}
                {summary && !summary.semester && (
                  <tr><td colSpan={5} className="text-center py-10 text-slate-500">Chưa có học kỳ nào</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={students.length} perPage={PER_PAGE} onChange={setPage} />
          {summary && summary.criteria.length > 0 && summary.maxTotal === 0 && (
            <p className="px-4 py-3 text-xs text-slate-500 border-t border-slate-100">Các tiêu chí chưa đặt điểm tối đa nên tổng đều bằng 0. Bấm "Sửa" từng tiêu chí để nhập điểm.</p>
          )}
        </div>
      </>}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
