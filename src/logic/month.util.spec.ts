import { MonthKeyError, monthKeyOf, monthRange } from './month.util';

describe('monthKeyOf (giờ Việt Nam)', () => {
  it.each([
    ['2026-11-15T10:00:00+07:00', '2026-11'],
    ['2026-10-31T23:59:59+07:00', '2026-10'], // = 16:59 UTC ngày 31/10
    ['2026-10-31T17:00:00Z', '2026-11'], // = 00:00 ngày 1/11 giờ VN
    ['2026-10-31T16:59:59Z', '2026-10'],
    ['2026-12-31T17:00:00Z', '2027-01'], // sang năm mới
  ])('%s -> %s', (iso, expected) => {
    expect(monthKeyOf(new Date(iso))).toBe(expected);
  });
});

describe('monthRange', () => {
  it('trả về [00:00 ngày 1, 00:00 ngày 1 tháng sau) theo giờ VN', () => {
    const { start, end } = monthRange('2026-11');
    expect(start.toISOString()).toBe('2026-10-31T17:00:00.000Z');
    expect(end.toISOString()).toBe('2026-11-30T17:00:00.000Z');
  });

  it('tháng 12 kéo sang năm sau', () => {
    expect(monthRange('2026-12').end.toISOString()).toBe('2026-12-31T17:00:00.000Z');
  });

  it('tháng 2 năm nhuận', () => {
    expect(monthRange('2028-02').end.toISOString()).toBe('2028-02-29T17:00:00.000Z');
  });

  it('khớp với monthKeyOf ở hai đầu khoảng', () => {
    const { start, end } = monthRange('2026-11');
    expect(monthKeyOf(start)).toBe('2026-11');
    expect(monthKeyOf(new Date(end.getTime() - 1))).toBe('2026-11');
    expect(monthKeyOf(end)).toBe('2026-12');
  });

  it.each([['2026-13'], ['2026-00'], ['2026-1'], ['11/2026'], ['']])('từ chối %p', (m) => {
    expect(() => monthRange(m)).toThrow(MonthKeyError);
  });
});
