// So khớp tìm kiếm không phân biệt hoa/thường và dấu tiếng Việt (giống frontend/src/lib/text.ts).
export const fold = (s: unknown) =>
  String(s ?? '').normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
