import { Select } from 'antd'

// Ô chọn vừa là dropdown vừa gõ để tìm (dùng cho lọc theo lớp / khóa). value '' = chưa lọc.
export default function SearchSelect({ value, onChange, options, placeholder, label, width = 170 }: {
  value: string; onChange: (v: string) => void; options: string[]; placeholder: string; label: string; width?: number
}) {
  return (
    <Select
      showSearch allowClear size="large" aria-label={label} placeholder={placeholder} style={{ width, minWidth: width }}
      value={value || undefined} onChange={v => onChange(v ?? '')}
      options={options.map(o => ({ value: o, label: o }))}
      filterOption={(input, opt) => String(opt?.label ?? '').toLowerCase().includes(input.trim().toLowerCase())}
      notFoundContent="Không có kết quả"
    />
  )
}
