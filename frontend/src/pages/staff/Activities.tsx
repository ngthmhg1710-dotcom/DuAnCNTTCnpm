import { AppstoreOutlined, CalendarOutlined, TeamOutlined, UnorderedListOutlined, PictureOutlined } from '@ant-design/icons'
import IconButton from '../../components/ui/IconButton'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getActivities, getSemesters, semesterOf, updateActivity, setActivityHidden, deleteActivity, type Activity, type Semester } from '../../lib/api'
import { DRL_SECTIONS } from '../../data/drl'
import { statusBadge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { Toast } from '../../components/ui/Toast'
import { usePaged } from '../../components/ui/Pagination'
import { has } from '../../lib/text'

type Action = 'publish' | 'hide' | 'show' | 'cancel' | 'restore' | 'delete'

const ACTIONS: Record<Action, { title: string; confirm: string; done: string; danger?: boolean; text: (t: string) => string }> = {
  publish: { title: 'Xác nhận công bố hoạt động', confirm: 'Xác nhận công bố', done: 'Đã công bố hoạt động!', text: t => `Công bố hoạt động "${t}" cho sinh viên đăng ký?` },
  hide: { title: 'Ẩn hoạt động', confirm: 'Ẩn hoạt động', done: 'Đã ẩn hoạt động khỏi sinh viên.', text: t => `Ẩn "${t}" khỏi danh sách sinh viên? Hoạt động chỉ có thể ẩn khi chưa có lượt đăng ký.` },
  show: { title: 'Hiện lại hoạt động', confirm: 'Hiện hoạt động', done: 'Đã hiện hoạt động cho sinh viên.', text: t => `Cho phép sinh viên thấy lại hoạt động "${t}"?` },
  cancel: { title: 'Hủy hoạt động', confirm: 'Xác nhận hủy', done: 'Đã hủy hoạt động.', danger: true, text: t => `Hủy hoạt động "${t}"? Lịch sử đăng ký được giữ lại nhưng hoạt động sẽ không được tính điểm rèn luyện.` },
  restore: { title: 'Khôi phục hoạt động', confirm: 'Khôi phục', done: 'Đã khôi phục hoạt động.', text: t => `Khôi phục hoạt động "${t}"?` },
  delete: { title: 'Xác nhận xóa hoạt động', confirm: 'Xác nhận xóa', done: 'Đã xóa hoạt động!', danger: true, text: t => `Xóa vĩnh viễn "${t}"? Chỉ xóa được khi chưa có sinh viên đăng ký.` },
}

const day = (iso: string) => new Date(iso).toISOString().slice(0, 10)

export default function StaffActivities() {
  const navigate = useNavigate()
  const [activities, setActivities] = useState<Activity[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [params] = useSearchParams()
  const [category, setCategory] = useState(params.get('category') ?? '') // từ link ở dashboard
  const [semesterId, setSemesterId] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [showDates, setShowDates] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [pending, setPending] = useState<{ id: number; action: Action } | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')

  const load = () => {
    setLoading(true)
    getActivities().then(setActivities).finally(() => setLoading(false))
  }
  useEffect(() => { load(); getSemesters().then(setSemesters).catch(() => {}) }, [])

  const categories = useMemo(() => [...new Set([...DRL_SECTIONS.map(s => s.name), ...activities.map(a => a.category)])], [activities])

  const filtered = activities.filter(a =>
    has(a.title, search) &&
    (!category || a.category === category) &&
    (!status || a.status === status) &&
    (!semesterId || semesterOf(semesters, a.startAt)?.id === Number(semesterId)) &&
    (!from || day(a.startAt) >= from) &&
    (!to || day(a.startAt) <= to)
  )
  const hasFilter = search || category || semesterId || status || from || to
  const clearFilters = () => { setSearch(''); setCategory(''); setSemesterId(''); setStatus(''); setFrom(''); setTo('') }

  const run = async () => {
    if (!pending) return
    const { id, action } = pending
    setBusy(true)
    try {
      if (action === 'delete') await deleteActivity(id)
      else if (action === 'hide' || action === 'show') await setActivityHidden(id, action === 'hide')
      else await updateActivity(id, {
        publish: { published: true }, cancel: { cancelled: true }, restore: { cancelled: false },
      }[action])
      setToast(ACTIONS[action].done)
      load()
    } catch (e: any) {
      setToast(e?.response?.data?.message?.toString() || 'Thao tác thất bại.')
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  const buttons = (a: Activity, compact: boolean) => {
    const sm = compact ? 'btn-secondary text-xs flex-1 justify-center py-2' : 'btn-secondary text-xs py-1 px-2'
    const primary = compact ? 'btn-primary text-xs flex-1 justify-center py-2' : 'btn-primary text-xs py-1 px-2'
    const red = `${sm} text-red-600 border-red-200`
    const go = (action: Action) => () => setPending({ id: a.id, action })
    const editable = new Date(a.startAt).getTime() > Date.now()
    if (!compact) {
      return (
        <>
          <IconButton icon="view" label="Xem" onClick={() => navigate(`/staff/activities/${a.id}`)} />
          {editable && <IconButton icon="edit" label="Sửa" onClick={() => navigate(`/staff/activities/${a.id}/edit`)} />}
          {a.status === 'Nháp' && <IconButton icon="publish" tone="primary" label="Công bố" onClick={go('publish')} />}
          {a.hidden && <IconButton icon="show" tone="success" label="Hiện" onClick={go('show')} />}
          {!a.hidden && a.published && !a.cancelled && a.registered === 0 && <IconButton icon="hide" label="Ẩn" onClick={go('hide')} />}
          {a.status === 'Đã hủy'
            ? <IconButton icon="restore" label="Khôi phục" onClick={go('restore')} />
            : a.registered > 0 || a.status !== 'Nháp'
              ? <IconButton icon="cancel" tone="danger" label="Hủy hoạt động" onClick={go('cancel')} />
              : <IconButton icon="delete" tone="danger" label="Xóa" onClick={go('delete')} />}
        </>
      )
    }
    return (
      <>
        <button onClick={() => navigate(`/staff/activities/${a.id}`)} className={sm}>Xem</button>
        {editable && <button onClick={() => navigate(`/staff/activities/${a.id}/edit`)} className={sm}>Sửa</button>}
        {a.status === 'Nháp' && <button onClick={go('publish')} className={primary}>Công bố</button>}
        {a.hidden && <button onClick={go('show')} className={primary}>Hiện</button>}
        {!a.hidden && a.published && !a.cancelled && a.registered === 0 && <button onClick={go('hide')} className={sm}>Ẩn</button>}
        {a.status === 'Đã hủy'
          ? <button onClick={go('restore')} className={sm}>Khôi phục</button>
          : a.registered > 0 || a.status !== 'Nháp'
            ? <button onClick={go('cancel')} className={red}>Hủy</button>
            : <button onClick={go('delete')} className={red}>Xóa</button>}
      </>
    )
  }

  const target = pending && activities.find(a => a.id === pending.id)
  const { rows: pageRows, pager } = usePaged(filtered, [search, category, status, semesterId, from, to].join("|"), viewMode === 'grid' ? 12 : 10) // lưới 2/3 cột: 12 thẻ thì kín hàng

  return (
    <div className="page-container">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý hoạt động</h1>
          <p className="text-slate-500 text-sm mt-1">{hasFilter ? `${filtered.length}/${activities.length}` : activities.length} hoạt động</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80" role="group" aria-label="Kiểu hiển thị">
            {([['list', 'Danh sách', <UnorderedListOutlined />], ['grid', 'Dạng thẻ', <AppstoreOutlined />]] as const).map(([v, label, icon]) => (
              <button key={v} type="button" aria-pressed={viewMode === v} onClick={() => setViewMode(v)} title={label}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${viewMode === v ? 'bg-blue-600 !text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                {icon}<span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
          <button onClick={() => navigate('/staff/activities/create')} className="btn-primary">+ Tạo hoạt động</button>
        </div>
      </div>

      <div className="card mb-5 p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input className="input flex-1 min-w-[220px] !min-h-[40px] !py-1.5" type="search" placeholder="Tìm theo tên..." aria-label="Tìm hoạt động" value={search} onChange={e => setSearch(e.target.value)} />
          <select className="select !min-h-[40px] !py-1.5 w-full sm:w-auto" aria-label="Lọc theo mục" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">Tất cả loại</option>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select>
          <select className="select !min-h-[40px] !py-1.5 w-full sm:w-auto" aria-label="Lọc theo trạng thái" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {['Nháp', 'Đã ẩn', 'Đang mở', 'Đóng đăng ký', 'Đã kết thúc', 'Đã hủy'].map(s => <option key={s}>{s}</option>)}
          </select>
          <select className="select !min-h-[40px] !py-1.5 w-full sm:w-auto" aria-label="Lọc theo học kỳ" value={semesterId} onChange={e => setSemesterId(e.target.value)}>
            <option value="">Tất cả học kỳ</option>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name} {s.year}</option>)}
          </select>
          <button type="button" onClick={() => setShowDates(v => !v)} aria-expanded={showDates} className={`btn-secondary !min-h-[40px] !py-1.5 text-sm gap-1.5 ${(from || to) ? '!border-blue-600 !text-blue-700' : ''}`}>
            Ngày{(from || to) ? ' •' : ''}
          </button>
          {hasFilter && <button onClick={clearFilters} className="btn-secondary !min-h-[40px] !py-1.5 text-sm">Xóa lọc</button>}
        </div>
        {showDates && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <label className="flex items-center gap-2">Từ
              <input type="date" className="input !w-auto !min-h-[36px] !py-1" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} />
            </label>
            <label className="flex items-center gap-2">đến
              <input type="date" className="input !w-auto !min-h-[36px] !py-1" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
            </label>
          </div>
        )}
      </div>

      {loading ? (
        <div className="card p-8 text-center text-slate-400 text-sm">Đang tải...</div>
      ) : (
        <>
          {/* Dạng thẻ: ảnh bìa như trang sinh viên */}
          {viewMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-4">
              {pageRows.map(a => (
                <article key={a.id} className="card overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                  <div className={`relative shrink-0 ${a.imageUrl ? 'h-40 bg-slate-100' : 'h-24 bg-gradient-to-br from-blue-500 to-sky-400'}`}>
                    {a.imageUrl && <img src={a.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                      <span className="min-w-0 flex items-center gap-1.5">
                        <span className="min-w-0 truncate text-xs font-semibold px-2.5 py-1 rounded-full bg-white/90 text-slate-700 shadow-sm" title={a.category}>{a.category}</span>
                        <span className={`shrink-0 text-xs font-semibold px-2 py-1 rounded-full shadow-sm ${a.online ? 'bg-blue-600 text-white' : 'bg-slate-800/80 text-white'}`}>{a.online ? 'Online' : 'Offline'}</span>
                      </span>
                      <span className="shrink-0 bg-white/95 rounded-full">{statusBadge(a.status)}</span>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div>
                      <h3 className="text-base font-bold leading-snug line-clamp-2">
                        <button onClick={() => navigate(`/staff/activities/${a.id}`)} className="text-left text-slate-800 hover:text-blue-700" title={a.title}>{a.title}</button>
                      </h3>
                      {a.unit && <p className="text-xs text-slate-500 mt-1 truncate" title={a.unit}>{a.unit}</p>}
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-600 pt-3 border-t border-slate-100 mt-auto">
                      <li className="flex gap-2"><CalendarOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span>{new Date(a.startAt).toLocaleDateString('vi-VN')}{a.endAt ? ` → ${new Date(a.endAt).toLocaleDateString('vi-VN')}` : ''}</span></li>
                      <li className="flex gap-2"><TeamOutlined className="mt-0.5 text-slate-400" aria-hidden="true" /><span>{a.registered}/{a.capacity ?? '—'} người đăng ký</span></li>
                    </ul>
                    <div className="flex flex-wrap gap-2">{buttons(a, true)}</div>
                  </div>
                </article>
              ))}
              {filtered.length === 0 && <div className="col-span-full card p-8 text-center text-slate-400 text-sm">Không có hoạt động nào</div>}
            </div>
          )}

          {/* Mobile Card View */}
          <div className={`${viewMode === 'grid' ? 'hidden' : 'block md:hidden'} space-y-3`}>
            {pageRows.map(a => (
              <div key={a.id} className="card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <button onClick={() => navigate(`/staff/activities/${a.id}`)} className="font-semibold text-slate-800 text-sm leading-snug text-left hover:text-blue-600 hover:underline">{a.title}</button> <span className={`ml-1.5 align-middle text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${a.online ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{a.online ? 'Online' : 'Offline'}</span>
                  <div className="shrink-0">{statusBadge(a.status)}</div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                  <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200">{a.category}</span>
                  {a.unit && <span className="badge bg-slate-100 text-slate-600 border border-slate-200">{a.unit}</span>}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div><span className="text-slate-400">Thời gian:</span> <span className="font-medium text-slate-700">{new Date(a.startAt).toLocaleDateString('vi-VN')}</span></div>
                  <div><span className="text-slate-400">Số lượng:</span> <span className="font-medium text-slate-700">{a.registered}/{a.capacity ?? '—'}</span></div>
                </div>
                <div className="pt-1 flex flex-wrap gap-2">{buttons(a, true)}</div>
              </div>
            ))}
            {filtered.length === 0 && <div className="card p-8 text-center text-slate-400 text-sm">Không có hoạt động nào</div>}
          </div>

          {/* Desktop Table View */}
          <div className={`${viewMode === 'grid' ? 'hidden' : 'hidden md:block'} card overflow-hidden`}>
            <div className="table-responsive-wrapper">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="table-header">
                    <th className="text-left px-4 py-3">Tên hoạt động</th>
                    <th className="text-left px-4 py-3">Loại</th>
                    <th className="text-left px-4 py-3">Đơn vị</th>
                    <th className="text-left px-4 py-3">Thời gian</th>
                    <th className="text-left px-4 py-3">Đăng ký</th>
                    <th className="text-left px-4 py-3">Trạng thái</th>
                    <th className="text-right px-4 py-3 whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {pageRows.map(a => (
                    <tr key={a.id} className="table-row">
                      <td className="px-4 py-3 font-medium text-slate-800 min-w-[240px] max-w-md whitespace-normal leading-snug">
                        <div className="flex items-center gap-3">
                          {a.imageUrl ? (
                            <img src={a.imageUrl} alt={a.title} className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-200" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0 text-base">
                              <PictureOutlined aria-hidden="true" />
                            </div>
                          )}
                          <button onClick={() => navigate(`/staff/activities/${a.id}`)} className="font-semibold text-slate-800 text-left hover:text-blue-600 hover:underline">{a.title}</button> <span className={`ml-1.5 align-middle text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${a.online ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{a.online ? 'Online' : 'Offline'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{a.category}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{a.unit ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{new Date(a.startAt).toLocaleDateString('vi-VN')}</td>
                      <td className="px-4 py-3 text-slate-600">{a.registered}/{a.capacity ?? '—'}</td>
                      <td className="px-4 py-3">{statusBadge(a.status)}</td>
                      <td className="px-4 py-3"><div className="flex justify-end gap-1 flex-nowrap whitespace-nowrap">{buttons(a, false)}</div></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr><td colSpan={7} className="text-center py-12 text-slate-400">Không có hoạt động nào</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {pending && target && (
        <Modal title={ACTIONS[pending.action].title} onClose={() => setPending(null)}>
          <p className="text-slate-600 text-sm mb-4">{ACTIONS[pending.action].text(target.title)}</p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setPending(null)} disabled={busy} className="btn-secondary">Hủy bỏ</button>
            <button onClick={run} disabled={busy} className={ACTIONS[pending.action].danger ? 'btn-danger' : 'btn-primary'}>
              {busy ? 'Đang xử lý...' : ACTIONS[pending.action].confirm}
            </button>
          </div>
        </Modal>
      )}

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
      {(filtered).length > 10 && <div className="card mt-4">{pager}</div>}
    </div>
  )
}
