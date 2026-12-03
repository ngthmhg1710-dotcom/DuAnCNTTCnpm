import { Select } from 'antd'
import { has } from '../../lib/text'

// Ô chọn vừa là dropdown vừa gõ để tìm (dùng cho lọc theo lớp / khóa). value '' = chưa lọc.
export default function SearchSelect({ value, onChange, options, placeholder, label, width = 170, block = false }: {
  value: string; onChange: (v: string) => void; options: (string | { value: string; label: string })[]; placeholder: string; label: string; width?: number; block?: boolean
}) {
  return (
    <Select
      showSearch allowClear size="large" aria-label={label} placeholder={placeholder} style={block ? { width: '100%' } : { width, minWidth: width }}
      value={value || undefined} onChange={v => onChange(v ?? '')}
      options={options.map(o => (typeof o === 'string' ? { value: o, label: o } : o))}
      filterOption={(input, opt) => has(opt?.label, input)}
      notFoundContent="Không có kết quả"
    />
  )
}
