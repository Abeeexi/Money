import { parseQuickEntry, QuickEntryError } from './quick-entry';

// "Bây giờ" = 10:00 ngày 02/11/2026 giờ Việt Nam
const NOW = new Date('2026-11-02T10:00:00+07:00');
const iso = (d: Date) => d.toISOString();

describe('parseQuickEntry', () => {
  it.each([
    ['45k cơm tấm', 45_000, 'EXPENSE', 'FOOD', 'cơm tấm'],
    ['cơm tấm 45k', 45_000, 'EXPENSE', 'FOOD', 'cơm tấm'],
    ['Grab đi học 35.000đ', 35_000, 'EXPENSE', 'TRANSPORT', 'Grab đi học'],
    ['200 nghìn tiền điện', 200_000, 'EXPENSE', 'BILLS', 'tiền điện'],
    ['1,5 tr tiền trọ', 1_500_000, 'EXPENSE', 'HOUSING', 'tiền trọ'],
    ['5tr lương', 5_000_000, 'INCOME', 'SALARY', 'lương'], // nhóm lương -> thu
    ['+500k mẹ cho', 500_000, 'INCOME', 'UNCATEGORIZED', 'mẹ cho'], // dấu + -> thu
    ['-1.800.000 đi chợ', 1_800_000, 'EXPENSE', 'FOOD', 'đi chợ'],
    ['phở 24 50k', 50_000, 'EXPENSE', 'FOOD', 'phở 24'], // ưu tiên số có đơn vị
    ['30000 gửi xe', 30_000, 'EXPENSE', 'TRANSPORT', 'gửi xe'], // số trần
    ['75k', 75_000, 'EXPENSE', 'UNCATEGORIZED', null],
  ])('%p', (text, amount, direction, category, description) => {
    expect(parseQuickEntry(text, NOW)).toMatchObject({ amount, direction, category, description });
  });

  it('mặc định là bây giờ', () => {
    expect(iso(parseQuickEntry('45k cơm', NOW).occurredAt)).toBe(iso(NOW));
  });

  it.each([
    ['45k cơm hôm nay', '2026-11-02T03:00:00.000Z'],
    ['45k cơm hôm qua', '2026-11-01T03:00:00.000Z'],
    ['Hôm kia 45k cơm', '2026-10-31T03:00:00.000Z'],
    ['45k cơm 28/10', '2026-10-28T05:00:00.000Z'], // dd/mm -> 12:00 giờ VN
    ['45k cơm 15/3/2025', '2025-03-15T05:00:00.000Z'],
  ])('ngày: %p', (text, expected) => {
    const e = parseQuickEntry(text, NOW);
    expect(iso(e.occurredAt)).toBe(expected);
    expect(e.description).toBe('cơm');
  });

  it('"28/12" gõ vào đầu tháng 1 là tháng 12 năm trước', () => {
    const jan = new Date('2027-01-03T09:00:00+07:00');
    expect(iso(parseQuickEntry('100k quà 28/12', jan).occurredAt)).toBe('2026-12-28T05:00:00.000Z');
  });

  it('nhóm chọn tay ghi đè nhóm tự đoán', () => {
    expect(parseQuickEntry('45k cơm', NOW, 'ENTERTAINMENT').category).toBe('ENTERTAINMENT');
    expect(parseQuickEntry('2tr thưởng dự án', NOW, 'SALARY').direction).toBe('INCOME');
  });

  it.each([
    ['', 'Hãy nhập số tiền'],
    ['   ', 'Hãy nhập số tiền'],
    ['cơm tấm', 'Không tìm thấy số tiền'],
    ['0k cơm', 'khác 0'],
    ['45k cơm 31/02', 'Ngày không hợp lệ'],
  ])('báo lỗi dễ hiểu: %p', (text, message) => {
    expect(() => parseQuickEntry(text, NOW)).toThrow(QuickEntryError);
    expect(() => parseQuickEntry(text, NOW)).toThrow(message);
  });
});
