import { useEffect } from 'react'

export default function MobileTableCards() {
  useEffect(() => {
    const root = document.getElementById('root')
    if (!root) return

    const addLabels = () => {
      root.querySelectorAll<HTMLTableElement>('.portal-shell main table, .student-portal main table').forEach(table => {
        const headerRows = table.tHead?.rows
        const headerRow = headerRows?.[headerRows.length - 1] ?? Array.from(table.rows).find(row =>
          Array.from(row.cells).some(cell => cell.tagName === 'TH'),
        )
        if (!headerRow) return

        const labels = Array.from(headerRow.cells).map(cell => cell.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        if (!labels.some(Boolean)) return

        table.classList.add('mobile-card-table')
        table.closest<HTMLElement>('.table-responsive-wrapper, .overflow-x-auto')?.classList.add('mobile-card-table-wrapper')

        Array.from(table.tBodies).forEach(body => {
          Array.from(body.rows).forEach(row => {
            let columnIndex = 0
            Array.from(row.cells).forEach(cell => {
              const label = labels[columnIndex]
              if (cell.tagName === 'TD' && cell.colSpan === 1 && label) {
                cell.dataset.mobileLabel = label
              }
              columnIndex += cell.colSpan
            })
          })
        })
      })
    }

    addLabels()
    const observer = new MutationObserver(addLabels)
    observer.observe(root, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])

  return null
}
