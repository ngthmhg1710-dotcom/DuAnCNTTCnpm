import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircleOutlined } from '@ant-design/icons'
import { getActivity, registerActivity, cancelRegisterActivity, getStudentRegistrations, type ActivityDetail } from '../../lib/api'
import { statusBadge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { Toast } from '../../components/ui/Toast'
import { findDrlOption } from '../../data/drl'
import Linkify from '../../components/ui/Linkify'
import { BackLink, Chip, DetailList, Section, StateCard } from '../../components/ui/PageParts'

const fmt = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

export default function StudentActivityDetail() {
  const { id } = useParams()
  const [act, setAct] = useState<ActivityDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [registered, setRegistered] = useState(false)
  const [canCancel, setCanCancel] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showCancel, setShowCancel] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (id) {
      setLoading(true)
      getActivity(id)
        .then(setAct)
        .catch(() => setAct(null))
        .finally(() => setLoading(false))
      // Trạng thái đăng ký lấy từ server (đúng trên mọi thiết bị), không dựa vào bộ nhớ trình duyệt.
      getStudentRegistrations().then(rows => {
        const mine = rows.find(r => r.activityId === Number(id))
        setRegistered(!!mine)
        setCanCancel(!!mine?.canCancel)
      }).catch(() => {})
    }
  }, [id])

  const errorOf = (e: any, fallback: string) => e?.response?.data?.message?.toString() || fallback

  const handleRegister = async () => {
    if (!act) return
    try {
      await registerActivity(act)
      setRegistered(true)
      setCanCancel(new Date(act.startAt) > new Date())
      setAct(prev => prev ? { ...prev, registered: prev.registered + 1 } : null)
      setToast('Đăng ký tham gia thành công!')
    } catch (e) {
      setToast(errorOf(e, 'Đăng ký thất bại, vui lòng thử lại.'))
    } finally {
      setShowModal(false)
    }
  }

  const handleCancel = async () => {
    if (!act) return
    try {
      await cancelRegisterActivity(act.id)
      setRegistered(false)
      setAct(prev => prev ? { ...prev, registered: Math.max(0, prev.registered - 1) } : null)
      setToast('Đã hủy đăng ký.')
    } catch (e) {
      setToast(errorOf(e, 'Hủy đăng ký thất bại, vui lòng thử lại.'))
    } finally {
      setShowCancel(false)
    }
  }

  if (loading || !act) {
    return (
      <div className="page-container max-w-4xl">
        <BackLink />
        <StateCard text={loading ? 'Đang tải chi tiết hoạt động...' : 'Không tìm thấy hoạt động.'} />
      </div>
    )
  }

  const rule = findDrlOption(act.ruleCode)
  const closedReason =
    act.status === 'Đã hủy' ? 'Hoạt động đã bị hủy'
    : act.status === 'Đã kết thúc' ? 'Hoạt động đã kết thúc'
    : act.status === 'Đóng đăng ký' ? 'Đã đóng đăng ký'
    : act.capacity && act.registered >= act.capacity ? 'Đã đủ số lượng'
    : undefined
  const audience = [
    act.targetClasses?.length ? `Lớp ${act.targetClasses.join(', ')}` : '',
    act.targetCohorts?.length ? `Khóa ${act.targetCohorts.join(', ')}` : '',
  ].filter(Boolean).join(' · ') || 'Tất cả sinh viên'
  const full = !!act.capacity && act.registered >= act.capacity

  return (
    <div className="page-container max-w-5xl">
      <BackLink />

      <div className="card overflow-hidden mb-5">
        {act.imageUrl && (
          <div className="w-full h-56 sm:h-72 overflow-hidden bg-slate-100">
            <img src={act.imageUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-slate-800 leading-snug">{act.title}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {statusBadge(act.status)}
              <Chip tone={act.online ? 'blue' : 'slate'}>{act.online ? 'Online' : 'Offline'}</Chip>
              <Chip>{act.category}</Chip>
              {full && <Chip tone="amber">Đã đủ số lượng</Chip>}
            </div>
          </div>

          <div className="flex flex-col items-stretch md:items-end gap-2 shrink-0">
            {act.registrable === false ? null : !registered ? (
              <button onClick={() => setShowModal(true)} disabled={!!closedReason} title={closedReason} className="btn-primary justify-center font-semibold disabled:opacity-50 disabled:cursor-not-allowed">
                {closedReason ?? 'Đăng ký tham gia'}
              </button>
            ) : (
              <>
                <span className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
                  <CheckCircleOutlined aria-hidden="true" /> Bạn đã đăng ký
                </span>
                {canCancel
                  ? <button onClick={() => setShowCancel(true)} className="btn-secondary justify-center text-red-600 border-red-200 hover:bg-red-50">Hủy đăng ký</button>
                  : <span className="text-xs text-slate-500 text-center md:text-right">Đã quá hạn hủy đăng ký</span>}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {<Section title="Thông tin hoạt động">
            <DetailList items={[
              ...(!act.unit && !act.location ? [] : [['Đơn vị tổ chức', act.unit ?? 'Chưa xác định'] as [string, string]]),
              ...(!act.location ? [] : [['Địa điểm', act.location ?? 'Chưa xác định'] as [string, string]]),
              ['Bắt đầu', fmt(act.startAt)],
              ...(!act.location && !act.endAt ? [] : [['Kết thúc', act.endAt ? fmt(act.endAt) : 'Chưa xác định'] as [string, string]]),
              ...(!act.capacity ? [] : [['Số lượng', `${act.registered}/${act.capacity ?? '—'} người`] as [string, string]]),
              ...(!act.location ? [] : [['Đối tượng', audience] as [string, string]]),
            ]} />
          </Section>}
          <Section title={!act.location ? 'Nội dung' : 'Mô tả'}>
            <p className={`text-slate-800 leading-relaxed whitespace-pre-wrap break-words ${(!act.location) ? 'text-[15px]' : 'text-sm'}`}>{act.description ? <Linkify text={act.description} /> : 'Không có mô tả.'}</p>
          </Section>
        </div>

        <Section title="Tiêu chí liên quan" className="self-start">
          <div className="rounded-lg bg-blue-50 p-3.5 text-sm">
            <div className="font-semibold text-blue-900">{rule ? `${rule.section.article}. ${rule.section.name}` : act.category}</div>
            {rule && <div className="text-blue-800 text-xs mt-1">{rule.item.label} · {rule.option.label}</div>}
            <div className="text-blue-900 text-sm mt-2 font-semibold">
              {act.points ? `+${act.points} điểm/lần` : 'Chưa gắn điểm theo quy chế'}
            </div>
            {act.points ? <div className="text-xs text-blue-800 mt-0.5">Mỗi mục lớn tối đa 20 điểm.</div> : null}
          </div>
          <p className="text-xs text-slate-500 mt-3">Thông tin hỗ trợ theo dõi, không phải chấm điểm rèn luyện chính thức.</p>
        </Section>
      </div>

      {showModal && (
        <Modal title="Xác nhận đăng ký tham gia" onClose={() => setShowModal(false)}>
          <p className="text-slate-600 text-sm mb-4">Bạn có chắc chắn muốn đăng ký tham gia hoạt động <strong>"{act.title}"</strong>?</p>
          <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-600 mb-4 space-y-1">
            <div>Thời gian: {fmt(act.startAt)}</div>
            <div>Địa điểm: {act.location ?? 'Chưa xác định'}</div>
          </div>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowModal(false)} className="btn-secondary">Hủy</button>
            <button onClick={handleRegister} className="btn-primary">Xác nhận đăng ký</button>
          </div>
        </Modal>
      )}

      {showCancel && (
        <Modal title="Hủy đăng ký" onClose={() => setShowCancel(false)}>
          <p className="text-slate-600 text-sm mb-4">Bạn có chắc chắn muốn hủy đăng ký hoạt động này không?</p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowCancel(false)} className="btn-secondary">Không</button>
            <button onClick={handleCancel} className="btn-danger">Hủy đăng ký</button>
          </div>
        </Modal>
      )}

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  )
}
