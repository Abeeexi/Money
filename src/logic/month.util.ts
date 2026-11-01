import { MonthKey } from './logic.types';

// Tháng tính theo giờ Việt Nam (UTC+7, không có giờ mùa hè):
// giao dịch lúc 23:30 ngày 31/10 giờ VN thuộc tháng 10, dù theo UTC đã là 16:30 ngày 31/10.

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const MONTH_KEY = /^(\d{4})-(0[1-9]|1[0-2])$/;

export class MonthKeyError extends Error {}

export function monthKeyOf(date: Date): MonthKey {
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  return `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Khoảng [start, end) của một tháng giờ VN, dạng Date (UTC). */
export function monthRange(month: MonthKey): { start: Date; end: Date } {
  const m = month.match(MONTH_KEY);
  if (!m) throw new MonthKeyError(`Tháng không hợp lệ: "${month}" (cần dạng YYYY-MM)`);
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  return {
    start: new Date(Date.UTC(year, monthIndex, 1) - VN_OFFSET_MS),
    end: new Date(Date.UTC(year, monthIndex + 1, 1) - VN_OFFSET_MS),
  };
}
