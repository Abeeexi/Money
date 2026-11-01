import { foldVietnamese } from './text.util';

// Chuẩn hóa số tiền VND về số nguyên (đồng). Không dùng phép tính float.
//
// Chấp nhận:
//   150000, "150000", "150.000", "150,000", "150.000đ", "VND 150,000", "150000.00"
//   "50k", "50 nghìn", "1,5tr", "1.5 triệu", "2 tỷ"
//   dấu "-" ở đầu = khoản chi (trả về số âm)
// Từ chối: số lẻ đồng (150000.5), chuỗi rác, 0, vượt Number.MAX_SAFE_INTEGER.

const MULTIPLIER_EXP: Record<string, number> = {
  k: 3,
  nghin: 3,
  ngan: 3,
  tr: 6,
  trieu: 6,
  m: 6,
  ty: 9,
  b: 9,
};

export class AmountParseError extends Error {}

export function parseAmountVnd(input: unknown): number {
  if (typeof input === 'number') return fromNumber(input);
  if (typeof input === 'string') return fromString(input);
  throw new AmountParseError('Số tiền phải là số hoặc chuỗi');
}

function fromNumber(n: number): number {
  if (!Number.isSafeInteger(n)) {
    throw new AmountParseError(`Số tiền không phải số nguyên đồng hợp lệ: ${n}`);
  }
  return ensureNonZero(n);
}

function fromString(raw: string): number {
  let s = foldVietnamese(raw).replace(/\s+/g, '');
  const negative = s.startsWith('-');
  s = s.replace(/^[-+]/, '');
  // Bỏ ký hiệu tiền tệ ở đầu/cuối: vnd, vnđ (đã fold thành vnd), ₫, đ (fold thành d)
  s = s.replace(/^(vnd|₫)/, '').replace(/(vnd|₫|dong|d)$/, '');

  const suffixMatch = s.match(/^([\d.,]+)(k|nghin|ngan|tr|trieu|m|ty|b)$/);
  const value = suffixMatch
    ? parseWithMultiplier(suffixMatch[1], MULTIPLIER_EXP[suffixMatch[2]], raw)
    : parsePlain(s, raw);

  if (!Number.isSafeInteger(value)) {
    throw new AmountParseError(`Số tiền quá lớn: "${raw}"`);
  }
  return ensureNonZero(negative ? -value : value);
}

/** "1,5" + 6 -> 1500000. Phần lẻ không được dài hơn số mũ (1.2345k không hợp lệ). */
function parseWithMultiplier(num: string, exp: number, raw: string): number {
  const m = num.match(/^(\d+)(?:[.,](\d+))?$/);
  if (!m) throw new AmountParseError(`Không đọc được số tiền: "${raw}"`);
  const intPart = m[1];
  const frac = m[2] ?? '';
  if (frac.length > exp) {
    throw new AmountParseError(`Số tiền có phần lẻ đồng: "${raw}"`);
  }
  // Ghép chuỗi chữ số rồi đệm 0: "1" + "5" + "00000" -> 1500000 (toàn số nguyên)
  return Number(intPart + frac + '0'.repeat(exp - frac.length));
}

function parsePlain(s: string, raw: string): number {
  if (/^\d+$/.test(s)) return Number(s);

  // Có phần thập phân ",00"/".00" ở cuối (sao kê ngân hàng): chỉ chấp nhận khi toàn số 0.
  const decimal = s.match(/^(.*\d)[.,](\d{1,2})$/);
  if (decimal) {
    if (!/^0+$/.test(decimal[2])) {
      throw new AmountParseError(`Số tiền có phần lẻ đồng: "${raw}"`);
    }
    return parsePlain(decimal[1], raw);
  }

  // Nhóm hàng nghìn bằng "." hoặc "," (nhưng không trộn lẫn): 1.234.567 / 1,234,567
  if (/^\d{1,3}(\.\d{3})+$/.test(s) || /^\d{1,3}(,\d{3})+$/.test(s)) {
    return Number(s.replace(/[.,]/g, ''));
  }
  throw new AmountParseError(`Không đọc được số tiền: "${raw}"`);
}

function ensureNonZero(n: number): number {
  if (n === 0) throw new AmountParseError('Số tiền phải khác 0');
  return n;
}
