/** Bỏ dấu tiếng Việt, đưa về chữ thường, gộp khoảng trắng. "Ăn  Uống" -> "an uong" */
export function foldVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Trim + gộp khoảng trắng; chuỗi rỗng -> null. */
export function cleanText(input: unknown, maxLength = 500): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.replace(/\s+/g, ' ').trim();
  if (cleaned === '') return null;
  return cleaned.slice(0, maxLength);
}
