import { AmountParseError, parseAmountVnd } from '../data/normalize-amount';
import { parseTimestamp } from '../data/normalize-timestamp';
import { cleanText, foldVietnamese } from '../data/text.util';
import { Category, TransactionDirection } from '../data/transaction.types';
import { classifyByDescription } from './classify-by-keywords';

// Ghi nhanh bằng một câu như nhắn tin:
//   "45k cơm tấm"            -> chi 45.000đ, Ăn uống, hôm nay
//   "+5tr lương"             -> thu 5.000.000đ, Lương
//   "200 nghìn tiền điện hôm qua", "phở 24 50k 02/11", "-1.800.000 đi chợ"
// Quy tắc:
// - Số tiền: ưu tiên token có đơn vị (k, tr, đ, nghìn...), không có thì lấy số trần đầu tiên.
// - Ngày: "hôm nay" (mặc định), "hôm qua", "hôm kia", "dd/mm", "dd/mm/yyyy" — giờ Việt Nam.
// - Thu/chi: dấu "+" / "-" trước số; không có dấu thì nhóm Lương là thu, còn lại là chi.
// - Nhóm: chọn tay > đoán theo từ khóa > UNCATEGORIZED.

export class QuickEntryError extends Error {}

export interface QuickEntry {
  amount: number;
  direction: TransactionDirection;
  category: Category;
  description: string | null;
  occurredAt: Date;
}

const VN_OFFSET_MS = 7 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;
const UNIT_TOKENS = new Set(['k', 'nghin', 'ngan', 'tr', 'trieu', 'ty', 'd', 'dong', 'vnd']);
const NUMBER_WITH_UNIT = /^[+-]?\d[\d.,]*(k|tr|m|ty|d|vnd|nghin|ngan|trieu|dong)$/;
const BARE_NUMBER = /^[+-]?\d[\d.,]*$/;
const DATE_TOKEN = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/;
const RELATIVE_DAYS: Record<string, number> = { nay: 0, qua: 1, kia: 2 };

interface Token {
  raw: string;
  folded: string;
  used: boolean;
}

export function parseQuickEntry(text: string, now: Date, categoryOverride?: Category): QuickEntry {
  const tokens: Token[] = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => ({ raw, folded: foldVietnamese(raw), used: false }));
  if (tokens.length === 0) throw new QuickEntryError('Hãy nhập số tiền và nội dung, ví dụ: 45k cơm trưa');

  const occurredAt = takeDate(tokens, now);
  const { amount, sign } = takeAmount(tokens);
  const description = cleanText(tokens.filter((t) => !t.used).map((t) => t.raw).join(' '), 500);

  const category = categoryOverride ?? classifyByDescription(description) ?? 'UNCATEGORIZED';
  const direction: TransactionDirection =
    sign === '+' ? 'INCOME' : sign === '-' ? 'EXPENSE' : category === 'SALARY' ? 'INCOME' : 'EXPENSE';

  return { amount, direction, category, description, occurredAt };
}

/** Tìm và đánh dấu đã dùng các token chỉ ngày. Không có -> `now`. */
function takeDate(tokens: Token[], now: Date): Date {
  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i].folded === 'hom' && tokens[i + 1].folded in RELATIVE_DAYS) {
      tokens[i].used = tokens[i + 1].used = true;
      return new Date(now.getTime() - RELATIVE_DAYS[tokens[i + 1].folded] * DAY_MS);
    }
  }
  for (const t of tokens) {
    const m = t.raw.match(DATE_TOKEN);
    if (!m) continue;
    t.used = true;
    const vnNow = new Date(now.getTime() + VN_OFFSET_MS);
    let year = m[3] ? Number(m[3]) : vnNow.getUTCFullYear();
    const at = (y: number) => {
      try {
        return parseTimestamp(`${m[1]}/${m[2]}/${y} 12:00`);
      } catch {
        throw new QuickEntryError(`Ngày không hợp lệ: "${t.raw}"`);
      }
    };
    let date = at(year);
    // "28/12" gõ vào đầu tháng 1 -> hiểu là năm trước, không phải tương lai
    if (!m[3] && date.getTime() > now.getTime() + DAY_MS) date = at(--year);
    return date;
  }
  return now;
}

function takeAmount(tokens: Token[]): { amount: number; sign: '+' | '-' | null } {
  const free = tokens.filter((t) => !t.used);
  // Ưu tiên số có đơn vị ("50k", "1,5tr", hoặc "200" + "nghìn"), rồi mới tới số trần
  let start = free.findIndex(
    (t, i) => NUMBER_WITH_UNIT.test(t.folded) || (BARE_NUMBER.test(t.folded) && UNIT_TOKENS.has(free[i + 1]?.folded ?? '')),
  );
  if (start === -1) start = free.findIndex((t) => BARE_NUMBER.test(t.folded));
  if (start === -1) throw new QuickEntryError('Không tìm thấy số tiền. Ví dụ: 45k cơm trưa, 5tr lương');

  const parts = [free[start]];
  const next = free[start + 1];
  if (next && UNIT_TOKENS.has(next.folded)) parts.push(next);

  const raw = parts.map((p) => p.raw).join(' ');
  let amount: number;
  try {
    amount = Math.abs(parseAmountVnd(raw));
  } catch (e) {
    if (e instanceof AmountParseError) throw new QuickEntryError(e.message);
    throw e;
  }
  parts.forEach((p) => (p.used = true));
  const first = raw.trim().charAt(0);
  return { amount, sign: first === '+' || first === '-' ? first : null };
}
