import { ExclamationCircleOutlined, ArrowRightOutlined, CheckOutlined } from '@ant-design/icons'
import { useEffect, useMemo, useState } from 'react'
import { Select } from 'antd'
import { has } from '../../lib/text'
import { useNavigate, useParams } from 'react-router-dom'
import { Toast } from '../../components/ui/Toast'
import { BackLink, PageHeader } from '../../components/ui/PageParts'
import { DRL_SECTIONS } from '../../data/drl'
import { createDeclaration, getActivities, getCategories, getDeclaration, getStudentRegistrations, updateDeclaration, type Activity, type EvidenceFile } from '../../lib/api'
import { PaperClipOutlined, FileTextOutlined } from '@ant-design/icons'

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) : '')
const fmt = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

// Images are shrunk to <=1280px JPEG so the request stays small; PDFs are sent as-is (<=2MB).
function readEvidence(file: File): Promise<EvidenceFile | null> {
  return new Promise(resolve => {
    const reader = new FileReader()
    reader.onerror = () => resolve(null)
    reader.onload = () => {
      const data = reader.result as string
      if (!file.type.startsWith('image/')) return resolve(file.size <= 2 * 1024 * 1024 ? { name: file.name, data } : null)
      const img = new Image()
      img.onerror = () => resolve(null)
      img.onload = () => {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = img.width * k
        c.height = img.height * k
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        resolve({ name: file.name, data: c.toDataURL('image/jpeg', 0.8) })
      }
      img.src = data
    }
    reader.readAsDataURL(file)
  })
}

export default function DeclarationCreate() {
  const navigate = useNavigate()
  const { id } = useParams() // có id (mã khai báo) = đang sửa bản nháp
  const isEdit = !!id
  const [toast, setToast] = useState('')
  const [ext, setExt] = useState(false)
  const [x, setX] = useState({ name: '', unit: '', type: '', startDate: '', location: '' })
  const [form, setForm] = useState({ activityId: 0, content: '', description: '' })
  // Mặc định là các mục điểm theo quy chế (cùng tên với nhóm tiêu chí), thay bằng danh sách thật của hệ thống khi tải xong, nên ô chọn không bao giờ trống.
  const [groups, setGroups] = useState<string[]>(() => DRL_SECTIONS.map(d => d.name))
  const [activities, setActivities] = useState<Activity[]>([])
  useEffect(() => { getCategories('CRITERIA_GROUP').then(l => { if (l.length) setGroups(l.map(c => c.name)) }).catch(() => {}) }, [])
  useEffect(() => { getActivities().then(list => setActivities(list.filter(a => a.status !== 'Đã hủy' && new Date(a.startAt) <= new Date()))).catch(() => setToast('Không tải được danh sách hoạt động.')) }, [])
  // Hoạt động sinh viên bị ghi vắng: gợi ý sẵn để khai báo lại nếu thực tế có tham gia.
  const [absentIds, setAbsentIds] = useState<number[]>([])
  useEffect(() => { getStudentRegistrations().then(l => setAbsentIds(l.filter(p => p.status === 'Vắng').map(p => p.activityId))).catch(() => {}) }, [])
  const absent = activities.filter(a => absentIds.includes(a.id))
  // Thông tin hoạt động lấy từ hoạt động đã chọn, sinh viên không sửa được.
  const picked = useMemo(() => activities.find(a => a.id === form.activityId), [activities, form.activityId])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [files, setFiles] = useState<EvidenceFile[]>([])

  // Sửa bản nháp: nạp lại dữ liệu đã lưu. Khai báo đã gửi thì không sửa được, quay về trang chi tiết.
  useEffect(() => {
    if (!id) return
    getDeclaration(id).then(d => {
      if (d.status !== 'Nháp') { navigate(`/student/declarations/${id}`, { replace: true }); return }
      if (d.external) {
        setExt(true)
        setX({ name: d.activity, unit: d.unit, type: d.type ?? '', startDate: d.startDate ?? '', location: d.location ?? '' })
      }
      setForm({ activityId: d.activityId ?? 0, content: d.content ?? '', description: d.description ?? '' })
      setFiles(d.files ?? [])
    }).catch(() => setToast('Không tải được bản nháp.'))
  }, [id])

  const validate = () => {
    const e: Record<string, string> = {}
    if (ext) {
      if (!x.name.trim()) e.name = 'Vui lòng nhập tên hoạt động'
      if (!x.unit.trim()) e.unit = 'Vui lòng nhập đơn vị tổ chức'
      if (!x.startDate) e.startDate = 'Vui lòng chọn ngày tham gia'
    } else if (!form.activityId) e.name = 'Vui lòng chọn hoạt động từ danh sách'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // draft = true: lưu nháp (chưa gửi cho cán bộ); false: gửi khai báo.
  const save = async (draft: boolean) => {
    if (!validate()) return
    const body = { ...(ext ? { external: x } : { activityId: form.activityId }), content: form.content, description: form.description, files }
    try {
      if (isEdit) await updateDeclaration(id!, { ...body, submit: !draft })
      else await createDeclaration({ ...body, draft })
      setToast(draft ? 'Đã lưu nháp khai báo.' : 'Khai báo đã được gửi thành công!')
      setTimeout(() => navigate('/student/declarations'), 1000)
    } catch (err: any) {
      setToast(err?.message || (draft ? 'Không lưu được bản nháp.' : 'Không gửi được khai báo.'))
    }
  }

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <div className="page-container max-w-3xl">
      <BackLink />
      <PageHeader title={isEdit ? 'Chỉnh sửa bản nháp' : 'Khai báo hoạt động mới'} subtitle="Gửi thông tin và minh chứng để cán bộ xác minh, ghi nhận vào điểm rèn luyện. Có thể lưu nháp để hoàn thiện sau." />

      <div className="card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="col-span-1 md:col-span-2 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={ext} onChange={e => { setExt(e.target.checked); setErrors({}) }} /> Hoạt động ngoài Khoa (chưa có trong hệ thống)
          </label>
          {ext ? (
            <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Tên hoạt động <span className="text-red-500">*</span></label>
                <input className="input" value={x.name} onChange={e => setX(v => ({ ...v, name: e.target.value }))} />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Đơn vị tổ chức <span className="text-red-500">*</span></label>
                <input className="input" value={x.unit} onChange={e => setX(v => ({ ...v, unit: e.target.value }))} />
                {errors.unit && <p className="text-red-500 text-xs mt-1">{errors.unit}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Ngày tham gia <span className="text-red-500">*</span></label>
                <input type="date" max={day(new Date().toISOString())} className="input" value={x.startDate} onChange={e => setX(v => ({ ...v, startDate: e.target.value }))} />
                {errors.startDate && <p className="text-red-500 text-xs mt-1">{errors.startDate}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Loại hoạt động</label>
                <Select className="w-full" size="large" allowClear placeholder="Chọn nhóm tiêu chí" notFoundContent="Không có dữ liệu"
                  value={x.type || undefined} onChange={(v: string | undefined) => setX(prev => ({ ...prev, type: v ?? '' }))}
                  options={groups.map(g => ({ value: g, label: g }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Địa điểm</label>
                <input className="input" value={x.location} onChange={e => setX(v => ({ ...v, location: e.target.value }))} />
              </div>
            </div>
          ) : (
            <>
          <div className="col-span-1 md:col-span-2">
            {absent.length > 0 && (
              <section aria-label="Hoạt động bị ghi vắng" className="mb-4 rounded-xl border border-slate-200 overflow-hidden">
                <header className="flex items-start gap-2.5 bg-slate-50 border-b border-slate-200 px-4 py-3">
                  <ExclamationCircleOutlined className="mt-0.5 text-amber-600" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">Hoạt động bạn đang bị ghi vắng</h3>
                    <p className="text-xs text-slate-500">Nếu thực tế có tham gia, hãy chọn và khai báo kèm minh chứng.</p>
                  </div>
                </header>
                <ul className="!mb-0 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {absent.map(a => {
                    const on = form.activityId === a.id
                    return (
                      <li key={a.id}>
                        <button type="button" aria-pressed={on} onClick={() => setForm(f => ({ ...f, activityId: a.id }))}
                          className={`group w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${on ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-slate-800">{a.title}</span>
                            <span className="block text-xs text-slate-500">{fmt(a.startAt)}</span>
                          </span>
                          <span className={`relative shrink-0 inline-flex items-center gap-1.5 min-h-11 rounded-lg px-5 text-sm font-bold text-white shadow-md ${on ? 'bg-green-700' : 'bg-red-600 ring-4 ring-red-100 group-hover:bg-red-700'}`}>
                            {!on && (
                              <span aria-hidden="true" className="absolute -top-1 -right-1 flex size-3">
                                <span className="absolute inline-flex size-full rounded-full bg-amber-400 opacity-75 motion-safe:animate-ping" />
                                <span className="relative inline-flex size-3 rounded-full bg-amber-500" />
                              </span>
                            )}
                            {on ? <><CheckOutlined aria-hidden="true" />Đã chọn</> : <>Chọn để khai báo<ArrowRightOutlined aria-hidden="true" /></>}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
            <label htmlFor="declarationcreate-f1" className="block text-sm font-medium text-slate-700 mb-1.5">Hoạt động <span className="text-red-500">*</span></label>
            <Select id="declarationcreate-f1" showSearch className="w-full" size="large" placeholder="Chọn hoạt động trong danh sách"
              value={form.activityId || undefined} onChange={(v: number) => setForm(f => ({ ...f, activityId: v }))}
              filterOption={(input, opt) => has(opt?.label, input)} notFoundContent="Không có hoạt động nào"
              options={[...activities].sort((x, y) => +new Date(y.startAt) - +new Date(x.startAt)).map(a => ({ value: a.id, label: `${a.title} (${fmt(a.startAt)})` }))} />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
            <p className="text-xs text-slate-400 mt-1">Chỉ khai báo được hoạt động đã có trong hệ thống. Thông tin bên dưới tự điền theo hoạt động bạn chọn.</p>
          </div>
          {picked && (
            <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 rounded-lg bg-slate-50 border border-slate-100 p-4 text-sm">
              <div><div className="text-xs text-slate-400">Loại hoạt động</div><div className="text-slate-800">{picked.category}</div></div>
              <div><div className="text-xs text-slate-400">Đơn vị tổ chức</div><div className="text-slate-800">{picked.unit || 'Khoa Công nghệ thông tin'}</div></div>
              <div><div className="text-xs text-slate-400">Thời gian</div><div className="text-slate-800">{fmt(picked.startAt)}{picked.endAt && day(picked.endAt) !== day(picked.startAt) ? ` đến ${fmt(picked.endAt)}` : ''}</div></div>
              <div><div className="text-xs text-slate-400">Địa điểm</div><div className="text-slate-800">{picked.location || 'Chưa cập nhật'}</div></div>
            </div>
          )}
            </>
          )}
          <div className="col-span-1 md:col-span-2">
            <label htmlFor="declarationcreate-f7" className="block text-sm font-medium text-slate-700 mb-1.5">Nội dung hoạt động</label>
            <textarea id="declarationcreate-f7" className="input min-h-[80px] resize-none" placeholder="Mô tả nội dung đã tham gia..." value={form.content} onChange={set('content')} />
          </div>
          <div className="col-span-1 md:col-span-2">
            <label htmlFor="declarationcreate-f8" className="block text-sm font-medium text-slate-700 mb-1.5">Mô tả thêm</label>
            <textarea id="declarationcreate-f8" className="input min-h-[60px] resize-none" placeholder="Thông tin bổ sung..." value={form.description} onChange={set('description')} />
          </div>
          <div className="col-span-1 md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Minh chứng</label>
            <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 text-center">
              <div className="text-slate-400 text-sm mb-2"><PaperClipOutlined aria-hidden="true" /> Kéo thả file hoặc click để chọn</div>
              <div className="text-slate-400 text-xs">Chấp nhận: PDF, JPG, PNG · Tối đa 3 file · PDF tối đa 2MB</div>
              <input type="file" className="hidden" id="fileUpload" multiple onChange={async e => {
                const read = await Promise.all(Array.from(e.target.files ?? []).map(readEvidence))
                const ok = read.filter((f): f is EvidenceFile => !!f)
                if (files.length + ok.length > 3) setToast('Chỉ được đính kèm tối đa 3 minh chứng. Các file dư đã bị bỏ qua.')
                else if (ok.length < read.length) setToast('Có file không đọc được hoặc quá lớn (PDF tối đa 2MB).')
                setFiles(prev => [...prev, ...ok].slice(0, 3))
                e.target.value = ''
              }} />
              <label htmlFor="fileUpload" className="btn-secondary mt-3 cursor-pointer inline-flex">Chọn file</label>
            </div>
            {files.length > 0 && (
              <div className="mt-2 space-y-1">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-lg text-sm">
                    <FileTextOutlined aria-hidden="true" /> <span className="text-slate-700">{f.name}</span>
                    <button onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} className="ml-auto text-slate-400 hover:text-red-500">&times;</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-2 sm:justify-end border-t border-slate-100">
          <button onClick={() => navigate(-1)} className="btn-secondary justify-center">Hủy</button>
          <button onClick={() => save(true)} className="btn-secondary justify-center">Lưu nháp</button>
          <button onClick={() => save(false)} className="btn-primary justify-center">Gửi khai báo</button>
        </div>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
