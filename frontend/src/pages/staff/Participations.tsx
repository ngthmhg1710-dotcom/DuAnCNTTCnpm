import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Toast } from '../../components/ui/Toast'
import { getActivities, getParticipations, importAttendanceFile, updateParticipationStatus, type Activity, type ParticipationRow } from '../../lib/api'
import { usePaged } from '../../components/ui/Pagination'
import SearchSelect from '../../components/ui/SearchSelect'
import { has, importError } from '../../lib/text'

const STATUS_LABEL: Record<string, string> = {
  REGISTERED: 'Đã đăng ký',
  ATTENDED: 'Đã tham gia',
  ABSENT: 'Vắng',
}
const CANCEL = 'CANCELLED'

export default function StaffParticipations() {
  // Mở từ trang chi tiết hoạt động thì đã chọn sẵn hoạt động đó: /staff/participations?activityId=...
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState<ParticipationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [unit, setUnit] = useState('')
  const [mode, setMode] = useState('') // '' | 'online' | 'offline'
  const [activities, setActivities] = useState<Activity[]>([])
  const [result, setResult] = useState<Awaited<ReturnType<typeof importAttendanceFile>> | null>(null)
  const [toast, setToast] = useState('')
  const activityId = params.get('activityId') ?? ''
  const activity = activities.find(a => String(a.id) === activityId)

  const load = () => getParticipations(activityId ? { activityId: Number(activityId) } : undefined)
    .then(setRows)
    .catch(() => setToast('Không tải được danh sách tham gia.'))
    .finally(() => setLoading(false))

  useEffect(() => { getActivities().then(setActivities).catch(() => {}) }, [])
  useEffect(() => { setLoading(true); load() }, [activityId])

  const pickActivity = (id: string) => {
    setResult(null)
    setParams(id ? { activityId: id } : {})
  }

  const onFile = async (file?: File) => {
    if (!file || !activityId) return
    setResult(await importAttendanceFile(Number(activityId), file))
    load()
  }

  const change = async (r: ParticipationRow, next: ParticipationRow['status'] | typeof CANCEL) => {
    if (next === CANCEL && !confirm(`Hủy đăng ký của ${r.name} (${r.mssv}) khỏi "${r.activity}"? Suất sẽ được trả lại.`)) return
    try {
      await updateParticipationStatus(r.id, next as ParticipationRow['status'])
      if (next === CANCEL) setRows(rs => rs.filter(x => x.id !== r.id))
      else setRows(rs => rs.map(x => (x.id === r.id ? { ...x, status: next as ParticipationRow['status'] } : x)))
      setToast(next === CANCEL ? 'Đã hủy đăng ký.' : `Đã chuyển ${r.mssv} sang "${STATUS_LABEL[next]}".`)
    } catch (e: any) {
      setToast(e?.response?.data?.message?.toString() || 'Không cập nhật được trạng thái. Vui lòng thử lại.')
    }
  }

  // Đơn vị và hình thức thuộc về hoạt động, nên lọc hoạt động trước rồi lấy lượt tham gia của chúng.
  const inScope = (a?: Activity) => (!unit || a?.unit === unit) && (!mode || (!!a && !!a.online === (mode === 'online')))
  const byId = new Map(activities.map(a => [a.id, a]))
  const scoped = rows.filter(r => inScope(byId.get(r.activityId)))
  const units = [...new Set(activities.map(a => a.unit).filter(Boolean) as string[])].sort()
  // Đổi bộ lọc mà hoạt động đang chọn không còn khớp thì bỏ chọn, tránh bảng trống khó hiểu.
  const dropActivity = () => { if (activityId) pickActivity('') }

  const q = search.trim().toLowerCase()
  const filtered = scoped.filter(r =>
    (!q || has(r.name, q) || has(r.mssv, q)) &&
    (!status || r.status === status)
  )
  const count = (s: string) => scoped.filter(r => r.status === s).length
  const { rows: pageRows, pager } = usePaged(filtered, `${activityId}|${status}|${search}|${unit}|${mode}`)

  return (
    <div className="page-container">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-800">Quản lý tham gia</h1>
        <p className="text-slate-500 text-sm mt-1">Điểm danh: đổi trạng thái sang Đã tham gia hoặc Vắng sau khi hoạt động diễn ra. Mọi thay đổi đều được ghi vào Audit Log.</p>
      </div>

      {/* Thống kê nhanh: bấm để lọc theo trạng thái */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {([
          ['', 'Tổng lượt', scoped.length, 'text-slate-800'],
          ['REGISTERED', 'Đã đăng ký', count('REGISTERED'), 'text-blue-700'],
          ['ATTENDED', 'Đã tham gia', count('ATTENDED'), 'text-emerald-700'],
          ['ABSENT', 'Vắng', count('ABSENT'), 'text-rose-700'],
        ] as const).map(([v, label, n, color]) => (
          <button key={label} type="button" aria-pressed={status === v} onClick={() => setStatus(v)}
            className={`card min-h-[72px] px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${status === v ? 'ring-2 ring-blue-600' : 'hover:border-slate-300'}`}>
            <span className={`block text-2xl font-bold ${color}`}>{loading ? '–' : n}</span>
            <span className="block text-xs text-slate-500">{label}</span>
          </button>
        ))}
      </div>

      <div className="card mb-5 p-4 flex flex-col lg:flex-row gap-3 lg:items-center">
        <div className="lg:flex-1 min-w-0">
          <SearchSelect block label="Chọn hoạt động" placeholder="Tất cả hoạt động" value={activityId} onChange={pickActivity} options={activities.filter(inScope).map(a => ({ value: String(a.id), label: a.title }))} />
        </div>
        <div className="lg:w-52 shrink-0">
          <SearchSelect block label="Lọc theo đơn vị tổ chức" placeholder="Tất cả đơn vị" value={unit} onChange={v => { setUnit(v); dropActivity() }} options={units} />
        </div>
        <div className="lg:w-44 shrink-0">
          <select className="select w-full !min-h-[40px] !py-1.5" aria-label="Lọc theo hình thức" value={mode} onChange={e => { setMode(e.target.value); dropActivity() }}>
            <option value="">Mọi hình thức</option>
            <option value="offline">Offline</option>
            <option value="online">Online</option>
          </select>
        </div>
        <div className="lg:w-60 shrink-0">
          <input className="input !min-h-[40px] !py-1.5" type="search" placeholder="Tìm theo tên, MSSV..." aria-label="Tìm sinh viên" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        {(activityId || status || search || unit || mode)
          ? <button onClick={() => { pickActivity(''); setStatus(''); setSearch(''); setUnit(''); setMode('') }} className="btn-secondary text-sm justify-center shrink-0 whitespace-nowrap">Xóa bộ lọc</button>
          : null}
      </div>

      {/* Import: thao tác phụ nên gập gọn, mở khi cần */}
      <details className="card mb-5 group">
        <summary className="cursor-pointer select-none list-none px-4 py-3 flex items-center justify-between gap-3 text-sm font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600">
          <span>Import điểm danh từ Google Sheet</span>
          <span className="text-xs font-normal text-slate-500 group-open:hidden">Mở</span>
          <span className="text-xs font-normal text-slate-500 hidden group-open:inline">Thu gọn</span>
        </summary>
        <div className="px-4 pb-4 border-t border-slate-100 pt-3">
          <p className="text-slate-500 text-sm mb-3">
            {activity
              ? <>Hoạt động đang chọn: <strong>{activity.title}</strong>. Chọn file CSV tải từ Google Sheet (cột MSSV); sinh viên có trong file sẽ chuyển sang "Đã tham gia".</>
              : 'Chọn một hoạt động ở trên trước, rồi chọn file CSV tải từ Google Sheet (cột MSSV).'}
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:items-center">
            <label className={`btn-primary ${activityId ? 'cursor-pointer' : 'opacity-50 pointer-events-none'}`}>
              Import điểm danh (CSV)
              <input type="file" accept=".csv" hidden onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <a href="/mau-diem-danh.csv" download className="btn-secondary">Tải file mẫu</a>
          </div>
          {result && (
            <div className="mt-3 text-sm" role="status">
              <div className="font-medium text-slate-800">Đã ghi nhận tham gia cho {result.updated + result.created} sinh viên (đăng ký trước: {result.updated}, không đăng ký trước: {result.created}).{result.errors.length > 0 && ` Có ${result.errors.length} sinh viên không được ghi nhận:`}</div>
              {result.errors.slice(0, 10).map(e => <div key={e} className="text-red-600">{importError(e)}</div>)}
            </div>
          )}
        </div>
      </details>

      {!loading && filtered.length !== scoped.length && <p className="text-xs text-slate-500 mb-2">Đang hiển thị {filtered.length}/{scoped.length} lượt</p>}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
          <thead>
            <tr className="table-header">
              <th className="text-left px-4 py-3">MSSV</th>
              <th className="text-left px-4 py-3">Họ tên</th>
              <th className="text-left px-4 py-3">Hoạt động</th>
              <th className="text-left px-4 py-3">Ngày đăng ký</th>
              <th className="text-left px-4 py-3">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading && (
              <tr><td colSpan={5} className="text-center py-10 text-slate-400">Đang tải...</td></tr>
            )}
            {!loading && pageRows.map(r => (
              <tr key={r.id} className="table-row">
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.mssv}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{r.name}</td>
                <td className="px-4 py-3 text-slate-600 max-w-[320px]"><span className="line-clamp-2" title={r.activity}>{r.activity}</span></td>
                <td className="px-4 py-3 text-slate-600">{new Date(r.registeredAt).toLocaleDateString('vi-VN')}</td>
                <td className="px-4 py-3">
                  <select
                    className={`table-status-select ${r.status === 'ATTENDED' ? 'status-open' : r.status === 'ABSENT' ? 'status-ended' : 'status-neutral'}`}
                    aria-label={`Trạng thái của ${r.name}`}
                    value={r.status}
                    onChange={e => change(r, e.target.value as ParticipationRow['status'] | typeof CANCEL)}
                  >
                    {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    <option value={CANCEL}>Hủy đăng ký</option>
                  </select>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={5} className="text-center py-10 text-slate-400">Không có dữ liệu tham gia</td></tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
      {(filtered).length > 10 && <div className="card mt-4">{pager}</div>}
    </div>
  )
}
