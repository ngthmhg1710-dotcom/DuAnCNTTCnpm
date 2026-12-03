import { useEffect, useState } from 'react'

interface PaginationProps {
  page: number
  total: number
  perPage?: number
  onChange: (p: number) => void
}

// Dãy trang gọn: 1 … 4 5 [6] 7 8 … 20
function pageList(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const set = new Set([1, pages, page - 1, page, page + 1])
  const out: (number | '…')[] = []
  let prev = 0
  for (const p of [...set].filter(p => p >= 1 && p <= pages).sort((a, b) => a - b)) {
    if (p - prev > 1) out.push('…')
    out.push(p)
    prev = p
  }
  return out
}

export function Pagination({ page, total, perPage = 10, onChange }: PaginationProps) {
  const pages = Math.ceil(total / perPage)
  if (pages <= 1) return null
  const btn = 'min-w-[36px] px-3 py-1 rounded border text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-blue-600'
  return (
    <nav aria-label="Phân trang" className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-sm text-slate-500">
      <span className="text-center sm:text-left text-xs sm:text-sm">Hiển thị {Math.min((page - 1) * perPage + 1, total)}–{Math.min(page * perPage, total)} trong {total} kết quả</span>
      <div className="flex gap-1 flex-wrap justify-center">
        <button onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Trang trước" className={`${btn} border-slate-200 disabled:opacity-40 hover:bg-slate-50`}>‹</button>
        {pageList(page, pages).map((p, i) => p === '…'
          ? <span key={`gap${i}`} className="px-1 py-1 text-slate-400" aria-hidden="true">…</span>
          : <button key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}
              className={`${btn} ${p === page ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-200 hover:bg-slate-50'}`}>{p}</button>)}
        <button onClick={() => onChange(page + 1)} disabled={page === pages} aria-label="Trang sau" className={`${btn} border-slate-200 disabled:opacity-40 hover:bg-slate-50`}>›</button>
      </div>
    </nav>
  )
}

// Cắt danh sách theo trang; resetKey đổi (lọc/tìm kiếm) thì về trang 1. Gọi trước mọi `return` sớm của component.
export function usePaged<T>(list: T[], resetKey: unknown = '', perPage = 10) {
  const [page, setPage] = useState(1)
  useEffect(() => { setPage(1) }, [resetKey])
  const pages = Math.max(1, Math.ceil(list.length / perPage))
  const current = Math.min(page, pages)
  return {
    rows: list.slice((current - 1) * perPage, current * perPage),
    pager: <Pagination page={current} total={list.length} perPage={perPage} onChange={setPage} />,
  }
}
