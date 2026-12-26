// So khớp khi tìm kiếm: không phân biệt hoa/thường, bỏ dấu tiếng Việt, và đưa chữ in đậm/ký tự đặc biệt
// (ví dụ "𝗩𝗨𝗡𝗡") về chữ thường để gõ "vunn" vẫn tìm ra.
export const fold = (s: unknown) =>
  String(s ?? '').normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim()

export const has = (text: unknown, query: unknown) => fold(text).includes(fold(query))

// Thông báo lỗi import: bỏ tiền tố "Dòng n:" vì đã có MSSV; chỉ giữ số dòng khi dòng đó thiếu thông tin để nhận ra.
export const importError = (e: string) => e.replace(/^Dòng (\d+): (.*)$/, (_, n, m: string) =>
  m.startsWith('thiếu') ? `Dòng ${n} trong file ${m}` : m.charAt(0).toUpperCase() + m.slice(1))
