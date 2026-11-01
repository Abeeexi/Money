import { parseTimestamp, TimestampParseError } from './normalize-timestamp';

const iso = (d: Date) => d.toISOString();

describe('parseTimestamp', () => {
  it('giữ nguyên ISO có múi giờ', () => {
    expect(iso(parseTimestamp('2026-11-01T10:00:00Z'))).toBe('2026-11-01T10:00:00.000Z');
    expect(iso(parseTimestamp('2026-11-01T17:00:00+07:00'))).toBe('2026-11-01T10:00:00.000Z');
  });

  it('chuỗi không có múi giờ được hiểu là giờ Việt Nam', () => {
    expect(iso(parseTimestamp('2026-11-01'))).toBe('2026-10-31T17:00:00.000Z');
    expect(iso(parseTimestamp('2026-11-01 08:30'))).toBe('2026-11-01T01:30:00.000Z');
    expect(iso(parseTimestamp('2026-11-01T08:30:15'))).toBe('2026-11-01T01:30:15.000Z');
  });

  it('đọc định dạng Việt Nam dd/mm/yyyy', () => {
    expect(iso(parseTimestamp('01/11/2026'))).toBe('2026-10-31T17:00:00.000Z');
    expect(iso(parseTimestamp('5/3/2026 07:05'))).toBe('2026-03-05T00:05:00.000Z');
    expect(iso(parseTimestamp('29-02-2028 23:59:59'))).toBe('2028-02-29T16:59:59.000Z');
  });

  it('đọc epoch giây và mili-giây', () => {
    expect(iso(parseTimestamp(1793520000))).toBe('2026-11-01T08:00:00.000Z');
    expect(iso(parseTimestamp(1793520000000))).toBe('2026-11-01T08:00:00.000Z');
    expect(iso(parseTimestamp('1793520000'))).toBe('2026-11-01T08:00:00.000Z');
  });

  it('nhận Date hợp lệ', () => {
    const d = new Date('2026-01-01T00:00:00Z');
    expect(parseTimestamp(d).getTime()).toBe(d.getTime());
  });

  it.each([
    ['31/02/2026'],
    ['29/02/2026'],
    ['2026-02-31T10:00:00+07:00'],
    ['2026-13-01'],
    ['01/11/2026 24:00'],
    ['hôm qua'],
    [''],
    [-5],
    [null],
    [new Date('invalid')],
  ])('từ chối %p', (input) => {
    expect(() => parseTimestamp(input)).toThrow(TimestampParseError);
  });
});
