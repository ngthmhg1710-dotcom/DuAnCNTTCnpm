import { useEffect, useState, Component, lazy, Suspense, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarOutlined,
  CheckCircleOutlined,
  EditOutlined,
  FileSearchOutlined,
  RightOutlined,
  ScheduleOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { getStaffDashboard, type StaffDashboardData, type StatFilters } from '../../lib/api'
import StatFilterBar from '../../components/ui/StatFilterBar'

// Biểu đồ nạp sau khi trang đã hiện, để không phải chờ thư viện biểu đồ mới thấy dashboard.
const Chart = lazy(() => import('../../components/ui/Chart'))
// Biểu đồ lỗi thì chỉ báo ở khung biểu đồ, không làm sập cả trang.
class ChartBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <Empty text="Không hiển thị được biểu đồ." /> : this.props.children }
}
const LazyChart = (p: { option: object; height: number }) => (
  <ChartBoundary>
    <Suspense fallback={<Empty text="Đang tải biểu đồ..." />}><Chart {...p} /></Suspense>
  </ChartBoundary>
)

function Empty({ text }: { text: string }) {
  return <div className="flex items-center justify-center min-h-[160px] text-sm text-slate-500">{text}</div>
}

// Màu theo ý nghĩa của trạng thái hoạt động (không dựa vào màu đơn thuần: biểu đồ còn có nhãn số và danh sách chữ).
const STATUS_COLORS: Record<string, string> = {
  'Đang mở': '#2563eb', 'Đã kết thúc': '#94a3b8', 'Nháp': '#f59e0b', 'Đóng đăng ký': '#8b5cf6', 'Đã hủy': '#ef4444',
}

const clickable = 'cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'

export default function StaffDashboard() {
  const navigate = useNavigate()
  const [filters, setFilters] = useState<StatFilters>(() => ({}))
  const [data, setData] = useState<StaffDashboardData | null>(null)
  const [failed, setFailed] = useState(false)
  const now = new Date()
  const hour = now.getHours()
  const greeting = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'

  useEffect(() => {
    setFailed(false)
    getStaffDashboard(filters).then(setData).catch(() => { setData(null); setFailed(true) })
  }, [filters])

  // Tỷ lệ sinh viên có điểm rèn luyện ước tính chưa đạt mục tiêu. Backend cũ chưa trả trường này thì hiện '—'.
  const hasBelow = typeof data?.belowTargetRate === 'number'
  const rate = Math.min(Math.max(data?.belowTargetRate ?? 0, 0), 100)
  const pending = data?.pendingVerification ?? 0
  const needMore = data?.needsMoreInfo ?? 0
  const attention = data?.attentionCount ?? 0
  const categories = (data?.byCategory ?? []).slice(0, 6)
  const maxCategory = Math.max(1, ...categories.map(c => c.value))

  const kpis = [
    { label: 'Sinh viên', value: data?.students, hint: 'Trong khoa', to: '/staff/students', icon: <TeamOutlined />, tone: 'bg-blue-50 text-blue-600' },
    { label: 'Hoạt động', value: data?.activities, hint: 'Trong bộ lọc', to: '/staff/activities', icon: <ScheduleOutlined />, tone: 'bg-violet-50 text-violet-600' },
    { label: 'Chờ xác minh', value: data?.pendingVerification, hint: 'Khai báo cần xử lý', to: '/staff/verifications', icon: <FileSearchOutlined />, tone: 'bg-amber-50 text-amber-600' },
    { label: 'Cần quan tâm', value: data?.attentionCount, hint: 'Sinh viên đang bị gắn cờ', to: '/staff/attention-students', icon: <WarningOutlined />, tone: 'bg-red-50 text-red-600' },
  ]

  const tasks = [
    { title: 'Khai báo chờ xác minh', hint: 'Cần tiếp nhận và xử lý', count: pending, to: '/staff/verifications', icon: <FileSearchOutlined /> },
    { title: 'Yêu cầu bổ sung', hint: 'Đang chờ sinh viên phản hồi', count: needMore, to: '/staff/verifications', icon: <EditOutlined /> },
    { title: 'Sinh viên cần quan tâm', hint: 'Tiến độ hoạt động thấp', count: attention, to: '/staff/attention-students', icon: <WarningOutlined /> },
  ]

  const circumference = 2 * Math.PI * 44

  return (
    <div className="page-container student-dashboard">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Cán bộ · {data?.semester ?? '...'}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mt-1">{greeting}, Cán bộ.</h1>
          <p className="text-sm text-slate-600 mt-1">Theo dõi sinh viên, hoạt động và các yêu cầu cần xử lý trong khoa.</p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
          <CalendarOutlined className="text-lg text-blue-600" />
          <div className="leading-tight">
            <div className="text-xs text-slate-500 capitalize">{now.toLocaleDateString('vi-VN', { weekday: 'long' })}</div>
            <div className="text-sm font-semibold text-slate-800">{now.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
        </div>
      </header>

      <StatFilterBar value={filters} onChange={setFilters} />
      {failed && <div role="alert" className="mb-4 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm px-3 py-2">Không tải được số liệu. Kiểm tra kết nối rồi tải lại trang.</div>}

      {/* Số liệu chính */}
      <section aria-label="Số liệu chính" className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {kpis.map(k => (
          <button
            key={k.label}
            onClick={() => navigate(k.to)}
            className={`card p-4 text-left flex items-start gap-3 hover:shadow-md hover:border-slate-300 ${clickable}`}
          >
            <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg shrink-0 ${k.tone}`} aria-hidden="true">{k.icon}</span>
            <span className="min-w-0">
              <span className="block text-sm text-slate-600">{k.label}</span>
              <span className="block text-2xl font-bold text-slate-800 leading-tight mt-0.5">{k.value ?? '—'}</span>
              <span className="block text-xs text-slate-500 mt-0.5">{k.hint}</span>
            </span>
          </button>
        ))}
      </section>

      {/* Việc cần xử lý + tỷ lệ tham gia */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        <section className="card p-5 flex flex-col">
          <h2 className="text-base font-semibold text-slate-800">Cần xử lý</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-2">Việc ưu tiên trong học kỳ hiện tại.</p>
          <ul className="divide-y divide-slate-100 flex-1">
            {tasks.map(t => (
              <li key={t.title}>
                <button onClick={() => navigate(t.to)} className={`w-full flex items-center gap-3 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${clickable}`}>
                  <span className={`min-w-[2.5rem] h-10 px-2 rounded-lg flex items-center justify-center text-base font-bold ${t.count > 0 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{data ? t.count : '—'}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">{t.title}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">{t.hint}</span>
                  </span>
                  <RightOutlined className="text-xs text-slate-400" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <button onClick={() => navigate('/staff/verifications')} className="btn-primary justify-center mt-4">
            <CheckCircleOutlined /> Xử lý xác minh
          </button>
        </section>

        <section className="card p-5 lg:col-span-2">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-800">Sinh viên chưa đạt điểm rèn luyện</h2>
              <p className="text-xs text-slate-500 mt-0.5">Tỷ lệ sinh viên có điểm ước tính thấp hơn mục tiêu của học kỳ.</p>
            </div>
            <button onClick={() => navigate('/staff/attention-students')} className={`text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap rounded ${clickable}`}>
              Xem danh sách <RightOutlined className="text-xs" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <div className="relative w-28 h-28 shrink-0 mx-auto sm:mx-0" role="img" aria-label={hasBelow ? `${rate}% sinh viên chưa đạt điểm rèn luyện` : 'Chưa có số liệu'}>
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="44" fill="none" stroke="#e2e8f0" strokeWidth="9" />
                <circle cx="50" cy="50" r="44" fill="none" stroke="#dc2626" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(circumference * rate) / 100} ${circumference}`} />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-slate-800">{hasBelow ? rate : '…'}</span>
                {hasBelow && <span className="text-sm font-semibold text-slate-500 ml-0.5">%</span>}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-red-50 px-4 py-3">
                  <div className="text-xs text-red-700">Chưa đạt yêu cầu</div>
                  <div className="text-xl font-bold text-slate-800 mt-0.5">{data?.belowTargetCount ?? '—'}</div>
                </div>
                <div className="rounded-lg bg-slate-50 px-4 py-3">
                  <div className="text-xs text-slate-500">Tổng sinh viên</div>
                  <div className="text-xl font-bold text-slate-800 mt-0.5">{data?.students ?? '—'}</div>
                </div>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                  <span>Tỷ lệ chưa đạt</span>
                  <span className="font-semibold text-slate-800">{hasBelow ? `${rate}%` : '—'}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100} aria-label="Tỷ lệ sinh viên chưa đạt điểm rèn luyện">
                  <div className="h-full rounded-full bg-red-500" style={{ width: `${rate}%` }} />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Biểu đồ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        <section className="card p-5 relative">
          <h2 className="text-base font-semibold text-slate-800">Hoạt động theo trạng thái</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-2">Theo bộ lọc đang chọn.</p>
          {data?.byStatus.length ? (
            <>
              <LazyChart height={250} option={{
                tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
                legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: '#475569' } },
                series: [{
                  type: 'pie', radius: ['48%', '72%'], center: ['50%', '44%'],
                  itemStyle: { borderColor: '#fff', borderWidth: 2 },
                  label: { formatter: '{c}', color: '#334155', fontWeight: 600 },
                  data: data.byStatus.map(x => ({ ...x, itemStyle: { color: STATUS_COLORS[x.name] ?? '#64748b' } })),
                }],
              }} />
              <ul className="sr-only">{data.byStatus.map(x => <li key={x.name}>{x.name}: {x.value} hoạt động</li>)}</ul>
            </>
          ) : <Empty text="Chưa có dữ liệu." />}
        </section>

        <section className="card p-5 relative">
          <h2 className="text-base font-semibold text-slate-800">Hoạt động theo tháng</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-2">Số hoạt động diễn ra mỗi tháng.</p>
          {data?.byMonth.length ? (
            <>
              <LazyChart height={250} option={{
                tooltip: { trigger: 'axis' },
                grid: { left: 36, right: 12, top: 28, bottom: 28 },
                xAxis: { type: 'category', data: data.byMonth.map(x => x.name), axisLabel: { color: '#475569' }, axisLine: { lineStyle: { color: '#cbd5e1' } } },
                yAxis: { type: 'value', minInterval: 1, axisLabel: { color: '#475569' }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
                series: [{ type: 'bar', barMaxWidth: 34, itemStyle: { color: '#2563eb', borderRadius: [4, 4, 0, 0] }, label: { show: true, position: 'top', color: '#334155', fontWeight: 600 }, data: data.byMonth.map(x => x.value) }],
              }} />
              <ul className="sr-only">{data.byMonth.map(x => <li key={x.name}>{x.name}: {x.value} hoạt động</li>)}</ul>
            </>
          ) : <Empty text="Chưa có dữ liệu." />}
        </section>
      </div>

      {/* Hoạt động theo loại */}
      <section className="card p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Hoạt động theo loại</h2>
            <p className="text-xs text-slate-500 mt-0.5">Bấm vào một loại để xem danh sách hoạt động tương ứng.</p>
          </div>
          <button onClick={() => navigate('/staff/activities')} className={`text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap rounded ${clickable}`}>
            Xem tất cả <RightOutlined className="text-xs" aria-hidden="true" />
          </button>
        </div>
        {categories.length ? (
          <ul className="divide-y divide-slate-100">
            {categories.map((c, i) => (
              <li key={c.category}>
                <button onClick={() => navigate(`/staff/activities?category=${encodeURIComponent(c.category)}`)} className={`w-full flex items-center gap-4 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-slate-50 ${clickable}`}>
                  <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 text-sm font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold text-slate-800 truncate">{c.category}</span>
                      <span className="text-sm text-slate-600 whitespace-nowrap">{c.value} hoạt động</span>
                    </span>
                    <span className="block h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                      <span className="block h-full rounded-full bg-blue-500" style={{ width: `${(c.value / maxCategory) * 100}%` }} />
                    </span>
                  </span>
                  <RightOutlined className="text-xs text-slate-400" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : data ? <Empty text="Chưa có dữ liệu hoạt động." /> : <Empty text="Đang tải..." />}
      </section>
    </div>
  )
}
