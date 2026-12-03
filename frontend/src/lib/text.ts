// So khớp khi tìm kiếm: không phân biệt hoa/thường, bỏ dấu tiếng Việt, và đưa chữ in đậm/ký tự đặc biệt
// (ví dụ "𝗩𝗨𝗡𝗡") về chữ thường để gõ "vunn" vẫn tìm ra.
export const fold = (s: unknown) =>
  String(s ?? '').normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim()

export const has = (text: unknown, query: unknown) => fold(text).includes(fold(query))
