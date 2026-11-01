// Chuẩn hóa thời điểm giao dịch về Date (UTC bên trong).
// Chuỗi không kèm múi giờ được hiểu là giờ Việt Nam (UTC+07:00).

export const VN_OFFSET = '+07:00';

export class TimestampParseError extends Error {}

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const ISO_LOCAL = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const VN_DATE = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;

export function parseTimestamp(input: unknown): Date {
  if (input instanceof Date) return ensureValid(input, String(input));
  if (typeof input === 'number') return fromEpoch(input);
  if (typeof input !== 'string') throw new TimestampParseError('Thời gian phải là chuỗi, số hoặc Date');

  const s = input.trim();
  if (ISO_WITH_ZONE.test(s)) {
    // Kiểm tra ngày trước, vì new Date('2026-02-31T..') tự lùi sang tháng 3
    fromParts(s.slice(0, 4), s.slice(5, 7), s.slice(8, 10), '0', '0', '0', s);
    return ensureValid(new Date(s), s);
  }

  const iso = s.match(ISO_LOCAL);
  if (iso) return fromParts(iso[1], iso[2], iso[3], iso[4], iso[5], iso[6], s);

  const vn = s.match(VN_DATE);
  if (vn) return fromParts(vn[3], vn[2], vn[1], vn[4], vn[5], vn[6], s);

  if (/^\d{10}(\d{3})?$/.test(s)) return fromEpoch(Number(s));

  throw new TimestampParseError(`Không đọc được thời gian: "${input}"`);
}

/** Epoch < 1e12 coi là giây, ngược lại là mili-giây. */
function fromEpoch(n: number): Date {
  if (!Number.isFinite(n) || n <= 0) throw new TimestampParseError(`Epoch không hợp lệ: ${n}`);
  return ensureValid(new Date(n < 1e12 ? n * 1000 : n), String(n));
}

function fromParts(
  y: string, mo: string, d: string,
  h = '0', mi = '0', sec = '0', raw: string,
): Date {
  const [year, month, day, hour, minute, second] = [y, mo, d, h, mi, sec].map(Number);
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) {
    throw new TimestampParseError(`Thời gian không hợp lệ: "${raw}"`);
  }
  // Kiểm tra ngày tồn tại thật (vd 31/02 bị loại)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) throw new TimestampParseError(`Ngày không tồn tại: "${raw}"`);

  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const iso = `${pad(year, 4)}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}${VN_OFFSET}`;
  return ensureValid(new Date(iso), raw);
}

function ensureValid(date: Date, raw: string): Date {
  if (Number.isNaN(date.getTime())) throw new TimestampParseError(`Thời gian không hợp lệ: "${raw}"`);
  return date;
}
