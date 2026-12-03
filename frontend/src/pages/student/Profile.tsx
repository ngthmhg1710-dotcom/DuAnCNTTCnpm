import { useState, useEffect } from 'react'
import { getCurrentUser, getSemesters, type CurrentUser } from '../../lib/api'
import { Chip, DetailList, PageHeader } from '../../components/ui/PageParts'

const ROLE_LABEL: Record<string, string> = { STUDENT: 'Sinh viên', STAFF: 'Cán bộ', ADMIN: 'Quản trị viên' }

const getInitials = (name?: string) => {
  if (!name) return 'SV'
  const parts = name.trim().split(/\s+/)
  return parts.length >= 2 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : name.slice(0, 2).toUpperCase()
}

export default function StudentProfile() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [semester, setSemester] = useState('')

  useEffect(() => {
    getCurrentUser().then(setUser).catch(() => {})
    // Học kỳ hiện tại lấy từ hệ thống, không ghi cứng.
    getSemesters().then(list => { const s = list.find(x => x.isCurrent) ?? list[0]; if (s) setSemester(`${s.name} ${s.year}`) }).catch(() => {})
  }, [])

  return (
    <div className="page-container max-w-3xl">
      <PageHeader title="Hồ sơ cá nhân" subtitle="Thông tin tài khoản của bạn trong hệ thống." />

      <section className="card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 mb-6 border-b border-slate-100">
          <div className="w-16 h-16 rounded-xl bg-blue-600 flex items-center justify-center text-white text-2xl font-bold shrink-0" aria-hidden="true">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0">
            <div className="text-xl font-bold text-slate-800 leading-tight">{user?.name || 'Đang tải...'}</div>
            <div className="text-sm text-slate-600 mt-0.5 truncate">{user?.email}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip tone="blue">{ROLE_LABEL[user?.role ?? ''] ?? user?.role ?? 'Sinh viên'}</Chip>
              {semester && <Chip>{semester}</Chip>}
            </div>
          </div>
        </div>

        <DetailList items={[
          ['Mã số sinh viên', user?.username || '—'],
          ['Họ và tên', user?.name || '—'],
          ['Email trường', user?.email || '—'],
          ['Vai trò', ROLE_LABEL[user?.role ?? ''] ?? user?.role ?? '—'],
          ['Lớp', user?.className || ''],
          ['Ngành', user?.major || ''],
          ['Khoa', 'Công nghệ Thông tin'],
          ['Học kỳ hiện tại', semester || '—'],
        ]} />
      </section>
    </div>
  )
}
