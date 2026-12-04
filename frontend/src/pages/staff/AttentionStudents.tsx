import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  downloadReport, getAlertConfig, getAttentionStudents, getMessageStatus, getReminderSettings, saveAlertConfig, saveReminderSettings, sendReminders,
  type AlertConfig, type AttentionResult, type StatFilters,
} from '../../lib/api'
import StatFilterBar from '../../components/ui/StatFilterBar'
import { Toast } from '../../components/ui/Toast'
import { Modal } from '../../components/ui/Modal'
import { usePaged } from '../../components/ui/Pagination'
import { has } from '../../lib/text'

const PRIORITY_STYLE = {
  Cao: 'bg-red-50 text-red-700 border border-red-200',
  'Trung bình': 'bg-amber-50 text-amber-700 border border-amber-200',
  Thấp: 'bg-slate-50 text-slate-600 border border-slate-200',
} as const

const FIELDS: { key: keyof AlertConfig; label: string; hint: string; min: number; max: number }[] = [
  { key: 'lowBelow', label: 'Tham gia thấp: dưới', hint: 'số hoạt động đã tham gia', min: 1, max: 50 },
  { key: 'mediumBelow', label: 'Mức Cao: từ', hint: 'số hoạt động (dưới mức này là Trung bình)', min: 1, max: 50 },
  { key: 'targetPoints', label: 'Điểm mục tiêu', hint: 'điểm ước tính tối thiểu (0-100)', min: 0, max: 100 },
  { key: 'manyPending', label: 'Nhiều khai báo chờ: từ', hint: 'số khai báo đang chờ xử lý', min: 1, max: 100 },
]

// Rút gọn lý do cờ thành nhãn ngắn; lý do đầy đủ xem ở phần "Chi tiết" của từng dòng.
const FLAG_TONE: Record<string, string> = { NO_ACTIVITY: 'bg-rose-50 text-rose-700', MISSING_GROUP: 'bg-amber-50 text-amber-800', BELOW_TARGET: 'bg-slate-100 text-slate-700' }
const shortFlag = (f: { code: string; label: string; reason: string }) => {
  if (f.code === 'NO_ACTIVITY') return 'Chưa tham gia'
  if (f.code === 'MISSING_GROUP') return `Thiếu ${(f.reason.match(/"[^"]+"/g) ?? []).length || ''} nhóm`.replace('  ', ' ')
  if (f.code === 'BELOW_TARGET') return 'Dưới mục tiêu'
  return f.label
}

export default function StaffAttentionStudents() {
  const navigate = useNavigate()
  const [filters, setFilters] = useState<StatFilters>({})
  const [flag, setFlag] = useState('')
  const [search, setSearch] = useState('')
  const [data, setData] = useState<AttentionResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState<AlertConfig | null>(null)
  const [showConfig, setShowConfig] = useState(false)
  const [toast, setToast] = useState('')
  const [version, setVersion] = useState(0) // tăng sau khi đổi ngưỡng để tải lại

  useEffect(() => {
    setLoading(true)
    getAttentionStudents(filters, flag)
      .then(d => { setData(d); setConfig(c => c ?? d.config) })
      .catch(() => setToast('Không tải được danh sách.'))
      .finally(() => setLoading(false))
  }, [filters, flag, version])

  useEffect(() => {
    const availableIds = new Set((data?.students ?? []).map(s => s.id))
    setSelectedIds(current => new Set([...current].filter(id => availableIds.has(id))))
  }, [data])

  const saveConfig = async () => {
    if (!config) return
    if (config.lowBelow > config.mediumBelow) return setToast('Ngưỡng "Thấp" phải nhỏ hơn hoặc bằng ngưỡng "Cao".')
    try {
      setConfig(await saveAlertConfig(config))
      setToast('Đã lưu ngưỡng. Danh sách đã được tính lại.')
      setVersion(v => v + 1)
    } catch (e: any) {
      setToast(e?.response?.data?.message?.toString() || 'Không lưu được ngưỡng.')
    }
  }
  const [sending, setSending] = useState(false)
  const [confirmRemind, setConfirmRemind] = useState(false)
  const [forceRemind, setForceRemind] = useState(false)
  const [emailRemind, setEmailRemind] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [remindStudentIds, setRemindStudentIds] = useState<number[] | null>(null)

  const openRemindConfirm = () => {
    setRemindStudentIds(selectedIds.size ? Array.from(selectedIds) : null)
    setEmailRemind(false)
    setConfirmRemind(true)
  }

  const remind = async () => {
    setConfirmRemind(false)
    setSending(true)
    try {
      const r = await sendReminders(filters.semesterId, forceRemind, remindStudentIds ?? undefined, emailRemind)
      const emailText = r.emailed ? `, gửi email cho ${r.emailed} sinh viên` : ''
      const emailErrorText = r.emailErrors?.length ? `; email lỗi: ${r.emailErrors.join('; ')}` : ''
      setToast(r.sent || r.skipped ? `Đã nhắc ${r.sent} sinh viên${r.skipped ? `, bỏ qua ${r.skipped} người đã được nhắc trong 7 ngày` : ''}${emailText}${emailErrorText}.` : 'Không có sinh viên nào cần nhắc.')
    } catch (e: any) {
      setToast(e?.response?.data?.message?.toString() || 'Không gửi được nhắc nhở.')
    } finally {
      setSending(false)
    }
  }
  const [auto, setAuto] = useState<{ auto: boolean; email: boolean } | null>(null)
  const [emailOn, setEmailOn] = useState(false)
  useEffect(() => {
    getReminderSettings().then(setAuto).catch(() => {})
    getMessageStatus().then(s => setEmailOn(!!s.emailProvider)).catch(() => {})
  }, [])
  const changeAuto = async (patch: Partial<{ auto: boolean; email: boolean }>) => {
    if (!auto) return
    const next = { ...auto, ...patch }
    setAuto(next)
    try { await saveReminderSettings(next); setToast('Đã lưu cài đặt nhắc tự động.') } catch { setAuto(auto); setToast('Không lưu được cài đặt.') }
  }
  const resetConfig = () => getAlertConfig().then(setConfig)

  const q = search.trim().toLowerCase()
  const students = (data?.students ?? []).filter(s => !q || has(s.name, q) || has(s.mssv, q))
  const { rows: pageRows, pager } = usePaged(students, `${q}|${flag}|${students.length}`)
  const allPageSelected = pageRows.length > 0 && pageRows.every(s => selectedIds.has(s.id))

  const toggleStudent = (id: number) => {
    setSelectedIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const togglePage = () => {
    setSelectedIds(current => {
      const next = new Set(current)
      if (allPageSelected) pageRows.forEach(s => next.delete(s.id))
      else pageRows.forEach(s => next.add(s.id))
      return next
    })
  }

  return (
    <div className="page-container">
      <div className="mb-5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Sinh viên cần quan tâm</h1>
          <p className="text-slate-500 text-sm mt-1">{data?.semester ?? '...'} · {students.length} sinh viên bị gắn cờ theo các ngưỡng cảnh báo</p>
        </div>
        <div className="flex gap-2">
          <button onClick={openRemindConfirm} disabled={sending} className="btn-primary">{sending ? 'Đang gửi...' : selectedIds.size ? `Gửi nhắc nhở (${selectedIds.size})` : 'Gửi nhắc nhở'}</button>
          {selectedIds.size > 0 && <button onClick={() => setSelectedIds(new Set())} className="btn-secondary">Bỏ chọn</button>}
          <button onClick={() => setShowConfig(s => !s)} aria-expanded={showConfig} className="btn-secondary">Cài đặt</button>
          <button onClick={() => downloadReport('low-participation', filters).catch(() => setToast('Không xuất được Excel.'))} className="btn-secondary">Xuất Excel</button>
        </div>
      </div>

      {showConfig && (config || auto) && (
        <div className="card p-5 mb-5">
          {auto && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm pb-4 mb-4 border-b border-slate-100">
          <label className="flex items-center gap-2 text-slate-700 font-medium"><input type="checkbox" checked={auto.auto} onChange={e => changeAuto({ auto: e.target.checked })} /> Tự động nhắc hằng ngày sinh viên thiếu tiêu chí / có nguy cơ</label>
          <label className={`flex items-center gap-2 ${emailOn ? 'text-slate-700' : 'text-slate-400'}`}><input type="checkbox" disabled={!emailOn} checked={auto.email && emailOn} onChange={e => changeAuto({ email: e.target.checked })} /> Gửi kèm email{!emailOn && ' (chưa cấu hình email trên server)'}</label>
          <span className="text-xs text-slate-400">Mỗi sinh viên chỉ được nhắc lại sau 7 ngày. Cũng áp dụng cho nút "Gửi nhắc nhở" ở trên.</span>
          </div>
          )}
          {config && <>
          <div className="font-semibold text-slate-800 mb-1">Ngưỡng cảnh báo</div>
          <p className="text-xs text-slate-500 mb-4">Đổi ngưỡng rồi bấm Lưu: danh sách và báo cáo được tính lại ngay theo ngưỡng mới.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FIELDS.map(f => (
              <div key={f.key}>
                <label htmlFor={`alert-${f.key}`} className="block text-sm font-medium text-slate-700 mb-1">{f.label}</label>
                <input id={`alert-${f.key}`} type="number" min={f.min} max={f.max} className="input" value={config[f.key]} onChange={e => setConfig({ ...config, [f.key]: Number(e.target.value) })} />
                <div className="text-xs text-slate-400 mt-1">{f.hint}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-2 justify-end mt-4">
            <button onClick={resetConfig} className="btn-secondary">Hoàn tác</button>
            <button onClick={saveConfig} className="btn-primary">Lưu ngưỡng</button>
          </div>
          </>}
        </div>
      )}

      <StatFilterBar value={filters} onChange={setFilters} showCategory={false} semesterAllLabel="Học kỳ hiện tại">
        <input className="input !w-56" type="search" placeholder="Tìm theo tên, MSSV..." aria-label="Tìm sinh viên" value={search} onChange={e => setSearch(e.target.value)} />
        <select className="select" aria-label="Lọc theo lý do" value={flag} onChange={e => setFlag(e.target.value)}>
          <option value="">Tất cả lý do</option>
          {data?.summary?.map(s => <option key={s.code} value={s.code}>{s.label} ({s.count})</option>)}
        </select>
      </StatFilterBar>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="table-header">
                <th className="w-12 px-4 py-3 text-center">
                  <input type="checkbox" aria-label="Chọn tất cả sinh viên trên trang" checked={allPageSelected} onChange={togglePage} disabled={pageRows.length === 0} />
                </th>
                <th className="text-left px-4 py-3">Sinh viên</th>
                <th className="text-right px-4 py-3">Số HĐ</th>
                <th className="text-right px-4 py-3">Điểm ước tính</th>
                <th className="text-left px-4 py-3">Ưu tiên</th>
                <th className="text-left px-4 py-3">Lý do</th>
                <th className="px-4 py-3"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading && <tr><td colSpan={7} className="text-center py-10 text-slate-400">Đang tải...</td></tr>}
              {!loading && pageRows.map(s => (
                <tr key={s.id} className="table-row align-top">
                  <td className="px-4 py-3 text-center">
                    <input type="checkbox" aria-label={`Chọn ${s.name}`} checked={selectedIds.has(s.id)} onChange={() => toggleStudent(s.id)} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{s.name}</div>
                    <div className="text-xs text-slate-500"><span className="font-mono">{s.mssv}</span>{s.className ? ` · ${s.className}` : ''}{s.cohort ? ` · ${/^K/i.test(s.cohort) ? s.cohort : `K${s.cohort}`}` : ''}</div>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">{s.activities}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{s.score}{data?.target ? <span className="text-xs text-slate-400"> /{data.target}</span> : null}</td>
                  <td className="px-4 py-3"><span className={`badge ${PRIORITY_STYLE[s.priority] ?? PRIORITY_STYLE.Thấp}`}>{s.priority}</span></td>
                  <td className="px-4 py-3 whitespace-normal">
                    <div className="flex flex-wrap gap-1.5">
                      {(s.flags ?? []).map(f => (
                        <span key={f.code} className={`text-xs font-medium px-2 py-0.5 rounded-full ${FLAG_TONE[f.code] ?? 'bg-slate-100 text-slate-700'}`}>{shortFlag(f)}</span>
                      ))}
                    </div>
                    <details className="mt-1.5 group">
                      <summary className="cursor-pointer select-none list-none text-xs text-blue-600 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600">
                        <span className="group-open:hidden">Xem lý do</span><span className="hidden group-open:inline">Thu gọn</span>
                      </summary>
                      <ul className="mt-1 space-y-1 text-xs text-slate-500">
                        {(s.flags ?? []).map(f => <li key={f.code}><span className="font-semibold text-slate-700">{f.label}:</span> {f.reason}</li>)}
                      </ul>
                    </details>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => navigate(`/staff/students/${s.id}`)} className="btn-secondary text-xs py-1 whitespace-nowrap">Xem</button>
                  </td>
                </tr>
              ))}
              {!loading && students.length === 0 && (
                <tr><td colSpan={7} className="text-center py-10 text-slate-400">Không có sinh viên cần quan tâm theo bộ lọc và ngưỡng hiện tại</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-slate-400 mt-3">Thông tin chỉ để cán bộ tham khảo, hệ thống không tự quyết định hay thay đổi kết quả rèn luyện. Mức ưu tiên theo số cờ: 3 cờ trở lên là Cao, 2 cờ là Trung bình, 1 cờ là Thấp. Điểm ước tính tính từ hoạt động đã điểm danh trong học kỳ, chỉ để tham khảo.</p>
      {confirmRemind && (
        <Modal title="Gửi nhắc nhở" onClose={() => setConfirmRemind(false)}>
          <p className="text-sm text-slate-600">
            {remindStudentIds?.length
              ? `Gửi nhắc nhở tới ${remindStudentIds.length} sinh viên đã chọn?`
              : 'Gửi nhắc nhở tới tất cả sinh viên đang thiếu nhóm tiêu chí hoặc có nguy cơ không đạt mục tiêu?'}
            {' '}Mỗi sinh viên chỉ được nhắc lại sau 7 ngày.
          </p>
          <label className="flex items-start gap-2 text-sm text-slate-700 mt-3">
            <input type="checkbox" className="mt-1" checked={forceRemind} onChange={e => setForceRemind(e.target.checked)} />
            <span>Gửi lại cả những sinh viên đã được nhắc trong 7 ngày gần đây</span>
          </label>
          <label className={`flex items-start gap-2 text-sm mt-3 ${emailOn ? 'text-slate-700' : 'text-slate-400'}`}>
            <input type="checkbox" className="mt-1" checked={emailRemind} disabled={!emailOn} onChange={e => setEmailRemind(e.target.checked)} />
            <span>
              Gửi kèm email
              {!emailOn ? ' (chưa cấu hình email trên server)' : ''}
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-4">
            <button onClick={() => setConfirmRemind(false)} className="btn-secondary">Hủy</button>
            <button onClick={remind} className="btn-primary">Gửi nhắc nhở</button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
      {(students).length > 10 && <div className="card mt-4">{pager}</div>}
    </div>
  )
}
