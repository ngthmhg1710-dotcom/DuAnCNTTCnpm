import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Toast } from '../../components/ui/Toast'
import { Modal } from '../../components/ui/Modal'
import { createActivity, getActivity, getCategories, updateActivity } from '../../lib/api'
import { DRL_SECTIONS, DRL_SECTION_MAX, findDrlOption } from '../../data/drl'
import { DatePicker, Select } from 'antd'
import { DeleteOutlined, PictureOutlined, BellOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/vi'
import { BackLink } from '../../components/ui/PageParts'

dayjs.locale('vi')

// Form giữ thời gian dạng "YYYY-MM-DDTHH:mm" theo giờ máy; DatePicker chọn bằng lịch + cột giờ/phút.
const LOCAL = 'YYYY-MM-DDTHH:mm'
const toLocalInput = (iso: string) => dayjs(iso).format(LOCAL)
const pickerProps = {
  showTime: { format: 'HH:mm', minuteStep: 5 as const, defaultValue: dayjs('07:00', 'HH:mm') },
  format: 'HH:mm DD/MM/YYYY',
  needConfirm: false,
  size: 'large' as const,
}

const disableTimesAtOrBefore = (date: Dayjs | null, minimum: Dayjs) => {
  if (!date?.isSame(minimum, 'day')) return {}
  return {
    disabledHours: () => Array.from({ length: minimum.hour() }, (_, hour) => hour),
    disabledMinutes: (hour: number) => hour === minimum.hour()
      ? Array.from({ length: minimum.minute() + 1 }, (_, minute) => minute)
      : [],
  }
}

// Thu nhỏ ảnh về tối đa 1200px, JPEG 80% -> thường < 300KB, để danh sách hoạt động không nặng.
const shrinkImage = (file: File, max = 1200) =>
  createImageBitmap(file).then(img => {
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.8)
  })

// Online: tiêu đề = dòng đầu của nội dung (bỏ emoji/ký hiệu hai đầu). Không phân loại gì thêm, sinh viên đọc nội dung.
const clean = (t: string) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').slice(0, 200)
function parseOnline(text: string) {
  const lines = text.split(/\r?\n/).map(l => l.trim())
  const title = clean(lines.find(Boolean) ?? '')
  return { title }
}

export default function StaffActivityCreate() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = !!id
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(isEdit)
  const [activityStarted, setActivityStarted] = useState(false)
  const [reason, setReason] = useState('')
  const [showReasonModal, setShowReasonModal] = useState(false)
  const [form, setForm] = useState({ online: false, paste: false, registrable: true, title: '', category: '', ruleCode: '', points: 0, unit: '', location: '', startAt: '', endAt: '', capacity: '', description: '', imageUrl: '', targetClasses: [] as string[], targetCohorts: [] as string[], remindBeforeHours: '', remindEmail: false, remindMessage: '' })
  // Lớp do admin nhập ở Admin → Danh mục. Khóa tự tính: MSSV 5xx → K(2000+xx-1996), nên liệt kê các khóa đang học quanh năm nay.
  const [classOptions, setClassOptions] = useState<string[]>([])
  const thisK = new Date().getFullYear() - 1996
  const cohortOptions = Array.from({ length: 5 }, (_, i) => `K${thisK - 4 + i}`)
  useEffect(() => {
    getCategories('CLASS').then(list => setClassOptions(list.map(c => c.name))).catch(() => {})
  }, [])
  const [writing, setWriting] = useState(false) // cửa sổ lớn để soạn mô tả
  const pasted = form.paste // dán nội dung: không có ô ngày/địa điểm/số lượng
  const section = DRL_SECTIONS.find(s => s.name === form.category)
  const rule = findDrlOption(form.ruleCode)

  const pickSection = (e: React.ChangeEvent<HTMLSelectElement>) =>
    setForm(f => ({ ...f, category: e.target.value, ruleCode: '', points: 0 }))
  const pickRule = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const found = findDrlOption(e.target.value)
    setForm(f => ({ ...f, ruleCode: e.target.value, points: found?.option.variable ? 0 : found?.option.points ?? 0 }))
  }

  useEffect(() => {
    if (!id) return
    getActivity(id).then(a => {
      if (new Date(a.startAt).getTime() <= Date.now()) {
        setActivityStarted(true)
        return
      }
      setForm({
        online: !!a.online,
        paste: !a.location, // dán nội dung = không có địa điểm
        registrable: a.registrable !== false,
        title: a.title,
        category: a.category,
        ruleCode: a.ruleCode ?? '',
        points: a.points ?? 0,
        unit: a.unit ?? '',
        location: a.location ?? '',
        startAt: toLocalInput(a.startAt),
        endAt: a.endAt ? toLocalInput(a.endAt) : '',
        capacity: a.capacity ? String(a.capacity) : '',
        description: a.description ?? '',
        imageUrl: a.imageUrl ?? '',
        targetClasses: a.targetClasses ?? [],
        targetCohorts: a.targetCohorts ?? [],
        remindBeforeHours: a.remindBeforeHours ? String(a.remindBeforeHours) : '',
        remindEmail: !!a.remindEmail,
        remindMessage: a.remindMessage ?? '',
      })
    }).finally(() => setLoading(false))
  }, [id])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setToast('Dung lượng hình ảnh quá lớn (tối đa 5MB).')
        return
      }
      shrinkImage(file)
        .then(dataUrl => setForm(f => ({ ...f, imageUrl: dataUrl })))
        .catch(() => setToast('Không đọc được hình ảnh này.'))
    }
  }

  const [saving, setSaving] = useState(false)

  const parseIso = (val: string) => {
    if (!val) return undefined
    try {
      const d = new Date(val)
      if (!isNaN(d.getTime())) return d.toISOString()
    } catch (e) {}
    return new Date().toISOString()
  }

  const handleSave = async (publish?: boolean, confirmEdit = false) => {
    const on = pasted ? parseOnline(form.description) : null
    const title = on ? on.title : form.title.trim()
    const startAt = form.startAt ? new Date(form.startAt) : new Date()
    if (!title || !form.category) {
      setToast(on ? 'Vui lòng dán nội dung hoạt động và chọn mục lớn.' : 'Vui lòng nhập tên hoạt động và chọn mục lớn.')
      return
    }
    if (isEdit && !form.startAt) {
      setToast('Vui lòng chọn thời gian bắt đầu.')
      return
    }
    if (form.startAt && startAt <= new Date()) {
      setToast('Thời gian bắt đầu phải ở tương lai.')
      return
    }
    if (form.capacity && (!Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 1)) {
      setToast('Số lượng tối đa phải là số nguyên lớn hơn 0.')
      return
    }
    if (!form.endAt) {
      setToast('Vui lòng chọn ngày giờ kết thúc.')
      return
    }
    if (new Date(form.endAt) <= startAt) {
      setToast('Thời gian kết thúc phải sau thời gian bắt đầu.')
      return
    }
    if (!rule) {
      setToast('Vui lòng chọn mục nhỏ trong quy chế để tính điểm rèn luyện.')
      return
    }
    if (!Number.isInteger(form.points) || form.points < 0 || form.points > rule.option.points) {
      setToast(`Điểm phải là số nguyên từ 0 đến ${rule.option.points}.`)
      return
    }
    if (isEdit && !confirmEdit) {
      setShowReasonModal(true)
      return
    }
    if (isEdit && !reason.trim()) {
      setToast('Vui lòng nhập lý do cập nhật hoạt động.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        title,
        category: form.category,
        ruleCode: form.ruleCode,
        points: form.points,
        unit: on ? undefined : form.unit.trim() || undefined,
        location: pasted ? undefined : form.location.trim() || undefined,
        description: form.description.trim() || undefined,
        imageUrl: form.imageUrl.trim(), // '' = không có ảnh / xóa ảnh cũ
        targetClasses: form.targetClasses, // [] = mọi lớp
        targetCohorts: form.targetCohorts, // [] = mọi khóa
        startAt: form.startAt ? parseIso(form.startAt) : undefined,
        endAt: parseIso(form.endAt),
        capacity: !pasted && form.capacity ? Number(form.capacity) : undefined,
        remindBeforeHours: (!pasted || form.online) && form.remindBeforeHours ? Number(form.remindBeforeHours) : null, // null = không tự nhắc
        remindEmail: form.remindEmail,
        remindMessage: form.remindMessage.trim(),
        online: form.online,
        registrable: form.registrable,
      }
      if (isEdit) {
        await updateActivity(id!, { ...payload, reason: reason.trim() })
        setShowReasonModal(false)
        setToast('Đã cập nhật hoạt động.')
      } else {
        await createActivity({ ...payload, published: publish ?? false })
        setToast(publish ? 'Hoạt động đã được công bố và hiển thị cho sinh viên!' : 'Đã lưu nháp hoạt động thành công.')
      }
      setTimeout(() => navigate('/staff/activities'), 600)
    } catch (err: any) {
      setToast('Có lỗi khi lưu hoạt động: ' + (err?.response?.data?.message?.toString() || err?.message || 'Thất bại.'))
      setSaving(false)
    }
  }

  if (loading) return <div className="page-container"><div className="card p-8 text-center text-slate-400 text-sm">Đang tải...</div></div>
  if (activityStarted) return <div className="page-container max-w-3xl"><BackLink /><div className="card p-6 text-sm text-slate-600">Hoạt động đã bắt đầu nên không thể chỉnh sửa.</div></div>

  return (
    <div className="page-container max-w-3xl">
      <BackLink />
      <h1 className="text-2xl font-bold text-slate-800 mb-6">{isEdit ? 'Chỉnh sửa hoạt động' : 'Tạo hoạt động mới'}</h1>

      <div className="card p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          {/* Hình thức: gọn trong một hàng */}
          <div className="col-span-2 flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-slate-100 pb-4">
            {([
              ['Hình thức', [['Offline', !form.online, () => setForm(f => ({ ...f, online: false, paste: false, registrable: true }))], ['Online', form.online, () => setForm(f => ({ ...f, online: true, paste: true, registrable: false }))]]],
              ['Cách nhập', [['Nhập thông tin', !form.paste, () => setForm(f => ({ ...f, paste: false }))], ['Dán nội dung', form.paste, () => setForm(f => ({ ...f, paste: true }))]]],
            ] as const).map(([group, options]) => (
              <div key={group} className="inline-flex rounded-lg bg-slate-100 p-1" role="radiogroup" aria-label={group}>
                {options.map(([label, on, pick]) => (
                  <button key={label} type="button" role="radio" aria-checked={on} onClick={pick}
                    className={`min-h-[36px] rounded-md px-4 text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 ${on ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{label}</button>
                ))}
              </div>
            ))}
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.registrable} onChange={e => setForm(f => ({ ...f, registrable: e.target.checked }))} /> Cho sinh viên đăng ký
            </label>
          </div>
          <h2 className="col-span-2 text-base font-bold text-slate-800 mt-2">1. Thông tin hoạt động</h2>
          {!pasted && <div className="col-span-2">
            <label htmlFor="activitycreate-f1" className="block text-sm font-medium text-slate-700 mb-1.5">Tên hoạt động <span className="text-red-500">*</span></label>
            <input id="activitycreate-f1" className="input" placeholder="Nhập tên hoạt động" value={form.title} onChange={set('title')} />
          </div>}
          {!pasted && <div className="col-span-2">
            <label htmlFor="activitycreate-f3" className="block text-sm font-medium text-slate-700 mb-1.5">Đơn vị tổ chức</label>
            <input id="activitycreate-f3" className="input" placeholder="Tên đơn vị / CLB" value={form.unit} onChange={set('unit')} />
          </div>}
          {!pasted && <div>
            <label htmlFor="activitycreate-f5" className="block text-sm font-medium text-slate-700 mb-1.5">Địa điểm</label>
            <input id="activitycreate-f5" className="input" placeholder="Địa điểm tổ chức" value={form.location} onChange={set('location')} />
          </div>}
          <div>
            <label htmlFor="activitycreate-f6" className="block text-sm font-medium text-slate-700 mb-1.5">Bắt đầu (ngày, giờ)</label>
            <DatePicker id="activitycreate-f6" {...pickerProps} className="w-full" minDate={dayjs()}
              disabledTime={date => disableTimesAtOrBefore(date, dayjs())}
              placeholder="Để trống = lấy thời điểm đăng"
              value={form.startAt ? dayjs(form.startAt) : null}
              onChange={d => setForm(f => ({ ...f, startAt: d ? d.format(LOCAL) : '' }))} />
          </div>
          <div>
            <label htmlFor="activitycreate-f7" className="block text-sm font-medium text-slate-700 mb-1.5">Kết thúc (ngày, giờ) <span className="text-red-500">*</span></label>
            <DatePicker id="activitycreate-f7" {...pickerProps} className="w-full"
              minDate={form.startAt ? dayjs(form.startAt) : dayjs()}
              disabledTime={date => {
                const now = dayjs()
                const startAt = form.startAt ? dayjs(form.startAt) : now
                const minimum = startAt.isAfter(now) ? startAt : now
                return disableTimesAtOrBefore(date, minimum)
              }}
              placeholder="Chọn ngày giờ kết thúc"
              value={form.endAt ? dayjs(form.endAt) : null}
              onChange={d => setForm(f => ({ ...f, endAt: d ? d.format(LOCAL) : '' }))} />
          </div>
          <div className="col-span-2">
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <label htmlFor="activitycreate-f8" className="block text-sm font-medium text-slate-700">{pasted ? 'Nội dung hoạt động (dán nguyên bài đăng, các link sẽ bấm được)' : 'Mô tả hoạt động'}</label>
              <button type="button" onClick={() => setWriting(true)} className="btn-secondary text-xs py-1 px-3 shrink-0">Mở khung soạn lớn</button>
            </div>
            <textarea id="activitycreate-f8" className={pasted ? 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 resize-none overflow-hidden min-h-[240px]' : 'input min-h-[220px] resize-y'} ref={el => { if (el && pasted) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px' } }} placeholder={pasted ? 'Dán nội dung bài đăng vào đây, gồm cả các link form, bản tin…' : 'Nội dung, mục tiêu hoạt động...'} value={form.description} onChange={set('description')} />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Hình ảnh minh họa <span className="text-slate-400 font-normal">(tùy chọn, tối đa 5MB)</span>
            </label>
            {form.imageUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 group max-h-56 bg-slate-100 flex items-center justify-center">
                <img src={form.imageUrl} alt="Minh họa hoạt động" className="w-full h-56 object-cover" />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, imageUrl: '' }))}
                    className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 transition-colors shadow"
                  >
                    <DeleteOutlined aria-hidden="true" /> Xóa ảnh minh họa
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input type="file" accept="image/*" id="activity-image-file" className="peer sr-only" onChange={handleFileChange} />
                <label htmlFor="activity-image-file" className="btn-secondary cursor-pointer shrink-0 peer-focus-visible:outline-2 peer-focus-visible:outline-blue-600"><PictureOutlined aria-hidden="true" /> Chọn ảnh</label>
                <input className="input" aria-label="Đường dẫn ảnh" placeholder="hoặc dán đường dẫn ảnh" value={form.imageUrl} onChange={set('imageUrl')} />
              </div>
            )}
          </div>
          <h2 className="col-span-2 text-base font-bold text-slate-800 mt-2">2. Điểm rèn luyện theo quy chế</h2>
          <div className="col-span-2 space-y-3">
            <div>
              <label htmlFor="activitycreate-f2" className="block text-sm font-medium text-slate-700 mb-1.5">Mục lớn <span className="text-red-500">*</span></label>
              <select id="activitycreate-f2" className="select w-full" value={form.category} onChange={pickSection}>
                <option value="">-- Chọn mục lớn --</option>
                {DRL_SECTIONS.map(s => <option key={s.name} value={s.name}>{s.article}. {s.name} (tối đa {DRL_SECTION_MAX} điểm)</option>)}
                {form.category && !section && <option value={form.category}>{form.category} (loại cũ, không có trong quy chế)</option>}
              </select>
            </div>
            <div>
              <label htmlFor="activitycreate-rule" className="block text-sm font-medium text-slate-700 mb-1.5">Mục nhỏ <span className="text-red-500">*</span></label>
              <select id="activitycreate-rule" className="select w-full" value={form.ruleCode} onChange={pickRule} disabled={!section}>
                <option value="">{section ? '-- Chọn mục nhỏ --' : 'Chọn mục lớn trước'}</option>
                {section?.items.map(item => (
                  <optgroup key={item.label} label={item.label}>
                    {item.options.map(o => (
                      <option key={o.code} value={o.code}>{o.label} — {o.variable ? `tối đa ${o.points}` : o.points} điểm</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            {rule && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label htmlFor="activitycreate-points" className="text-sm font-medium text-slate-700 shrink-0">Điểm mỗi lần tham gia</label>
                <input id="activitycreate-points" type="number" min={0} max={rule.option.points} className="input sm:w-28"
                  value={form.points} readOnly={!rule.option.variable}
                  onChange={e => setForm(f => ({ ...f, points: Number(e.target.value) }))} />
                <span className="text-xs text-slate-500">
                  {rule.option.variable ? `Quy chế không quy định điểm cố định, nhập từ 0 đến ${rule.option.points}.` : `Theo ${rule.section.article} mục ${rule.option.code}.`}
                </span>
              </div>
            )}
          </div>
          {!pasted && <details className="col-span-2 rounded-lg border border-slate-200">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800">Đối tượng và số lượng <span className="font-normal text-slate-400">(mặc định: mọi sinh viên, không giới hạn)</span></summary>
            <div className="grid grid-cols-2 gap-4 px-4 pb-4">
          <div>
            <label htmlFor="activitycreate-f4" className="block text-sm font-medium text-slate-700 mb-1.5">Số lượng tối đa</label>
            <input id="activitycreate-f4" type="number" min={1} className="input" placeholder="Để trống nếu không giới hạn" value={form.capacity} onChange={set('capacity')} />
          </div>
          <div className="col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="activitycreate-classes" className="block text-sm font-medium text-slate-700 mb-1.5">Đối tượng: lớp</label>
              <Select id="activitycreate-classes" mode="multiple" allowClear className="w-full" size="large" placeholder="Tất cả các lớp"
                value={form.targetClasses} onChange={v => setForm(f => ({ ...f, targetClasses: v }))}
                options={classOptions.map(c => ({ value: c, label: c }))} />
            </div>
            <div>
              <label htmlFor="activitycreate-cohorts" className="block text-sm font-medium text-slate-700 mb-1.5">Đối tượng: khóa</label>
              <Select id="activitycreate-cohorts" mode="multiple" allowClear className="w-full" size="large" placeholder="Tất cả các khóa"
                value={form.targetCohorts} onChange={v => setForm(f => ({ ...f, targetCohorts: v }))}
                options={cohortOptions.map(c => ({ value: c, label: c }))} />
            </div>
            <p className="sm:col-span-2 text-xs text-slate-400 -mt-2">
              Để trống là mở cho mọi sinh viên. Chọn lớp/khóa thì chỉ sinh viên thuộc lớp/khóa đó mới đăng ký được.
              {!classOptions.length && ' Chưa có lớp nào: nhờ admin thêm ở Admin → Danh mục → Lớp.'}
            </p>
          </div>
            </div>
          </details>}
          {(!pasted || form.online) && <details className="col-span-2 rounded-lg border border-slate-200">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800"><BellOutlined aria-hidden="true" /> Tự động nhắc sinh viên <span className="font-normal text-slate-400">({form.online ? 'online: nhắc mọi sinh viên' : 'mặc định: không nhắc'})</span></summary>
            <div className="px-4 pb-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="activitycreate-remind" className="block text-sm font-medium text-slate-700 mb-1.5">{form.online ? 'Nhắc trước hạn kết thúc' : 'Nhắc trước giờ bắt đầu'}</label>
                <select id="activitycreate-remind" className="select w-full" value={form.remindBeforeHours} onChange={set('remindBeforeHours')}>
                  <option value="">Không tự nhắc</option>
                  {[1, 3, 6, 12, 24, 48, 72].map(h => <option key={h} value={h}>{h < 24 ? `${h} giờ` : `${h / 24} ngày`} trước</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:mt-7">
                <input type="checkbox" checked={form.remindEmail} disabled={!form.remindBeforeHours} onChange={e => setForm(f => ({ ...f, remindEmail: e.target.checked }))} /> Gửi kèm email
              </label>
            </div>
            {form.remindBeforeHours && (
              <div>
                <label htmlFor="activitycreate-remindmsg" className="block text-sm font-medium text-slate-700 mb-1.5">Nội dung nhắc (để trống dùng mẫu mặc định)</label>
                <textarea id="activitycreate-remindmsg" className="input min-h-[80px] resize-none" value={form.remindMessage} onChange={set('remindMessage')}
                  placeholder={'Chào {ten}, bạn đã đăng ký "{hoatdong}" lúc {thoigian} tại {diadiem}. Nhớ đến đúng giờ nhé!'} />
                <p className="text-xs text-slate-400 mt-1">Biến tự điền: {'{ten}'} {'{hoatdong}'} {'{thoigian}'} {'{diadiem}'}. Đổi giờ bắt đầu thì hệ thống sẽ nhắc lại.</p>
              </div>
            )}
            </div>
          </details>}
        </div>

        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button onClick={() => navigate(-1)} disabled={saving} className="btn-secondary">Hủy</button>
          {isEdit ? (
            <button onClick={() => handleSave()} disabled={saving} className="btn-primary">
              {saving ? 'Đang cập nhật...' : 'Lưu cập nhật'}
            </button>
          ) : (
            <>
              <button onClick={() => handleSave(false)} disabled={saving} className="btn-secondary">
                {saving ? 'Đang lưu...' : 'Lưu nháp'}
              </button>
              <button onClick={() => handleSave(true)} disabled={saving} className="btn-primary">
                {saving ? 'Đang công bố...' : 'Công bố'}
              </button>
            </>
          )}
        </div>
      </div>

      {writing && (
        <Modal title={pasted ? 'Nội dung hoạt động' : 'Mô tả hoạt động'} onClose={() => setWriting(false)} width="max-w-4xl">
          <textarea autoFocus aria-label="Nội dung hoạt động" className="input h-[65vh] resize-none text-[15px] leading-relaxed" value={form.description} onChange={set('description')}
            placeholder={pasted ? 'Dán nội dung bài đăng vào đây, gồm cả các link form, bản tin…' : 'Nội dung, mục tiêu hoạt động...'} />
          <div className="flex justify-end mt-4">
            <button type="button" onClick={() => setWriting(false)} className="btn-primary">Xong</button>
          </div>
        </Modal>
      )}

      {isEdit && showReasonModal && (
        <Modal title="Lý do cập nhật hoạt động" onClose={() => !saving && setShowReasonModal(false)}>
          <label htmlFor="activity-edit-reason" className="block text-sm font-medium text-slate-700 mb-1.5">
            Nhập lý do <span className="text-red-500">*</span>
          </label>
          <textarea
            id="activity-edit-reason"
            autoFocus
            className="input min-h-[110px] resize-y"
            maxLength={1000}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Nêu lý do cần cập nhật hoạt động"
          />
          <p className="mt-1 text-xs text-slate-500">Lý do được lưu trong nhật ký; nếu đổi lịch, địa điểm hoặc đơn vị, sinh viên đã đăng ký cũng sẽ thấy lý do này.</p>
          <div className="flex justify-end gap-3 mt-5">
            <button type="button" onClick={() => setShowReasonModal(false)} disabled={saving} className="btn-secondary">Hủy</button>
            <button type="button" onClick={() => handleSave(undefined, true)} disabled={saving || !reason.trim()} className="btn-primary">
              {saving ? 'Đang cập nhật...' : 'Xác nhận cập nhật'}
            </button>
          </div>
        </Modal>
      )}

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
