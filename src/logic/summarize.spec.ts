import { MoneyOverflowError } from './money.util';
import { summarizeMonth } from './summarize';
import { entry } from './test-helpers';

describe('summarizeMonth', () => {
  const entries = [
    entry(15_000_000, 'SALARY', '2026-11-05T09:00:00+07:00', 'INCOME'),
    entry(45_000, 'FOOD', '2026-11-01T12:00:00+07:00'),
    entry(55_000, 'FOOD', '2026-11-20T19:00:00+07:00'),
    entry(3_000_000, 'HOUSING', '2026-11-01T08:00:00+07:00'),
    entry(30_000, 'TRANSPORT', '2026-11-30T23:59:00+07:00'), // phút cuối tháng
    entry(99_000, 'FOOD', '2026-10-31T23:00:00+07:00'), // tháng trước -> bỏ
    entry(88_000, 'FOOD', '2026-12-01T00:00:00+07:00'), // tháng sau -> bỏ
  ];

  it('cộng đúng thu, chi, chênh lệch và chi theo category', () => {
    expect(summarizeMonth(entries, '2026-11')).toEqual({
      month: '2026-11',
      totalExpense: 3_130_000,
      totalIncome: 15_000_000,
      totalSaved: 0,
      net: 11_870_000,
      expenseByCategory: { FOOD: 100_000, HOUSING: 3_000_000, TRANSPORT: 30_000 },
      transactionCount: 5,
    });
  });

  it('khoản để dành không tính vào chi tiêu, nhưng trừ vào tiền còn lại', () => {
    const s = summarizeMonth(
      [...entries, entry(2_000_000, 'SAVING', '2026-11-06T09:00:00+07:00'), entry(500_000, 'SAVING', '2026-11-25T09:00:00+07:00')],
      '2026-11',
    );
    expect(s.totalExpense).toBe(3_130_000);
    expect(s.totalSaved).toBe(2_500_000);
    expect(s.net).toBe(15_000_000 - 3_130_000 - 2_500_000);
    expect(s.expenseByCategory).not.toHaveProperty('SAVING');
    expect(s.transactionCount).toBe(7);
  });

  it('thu nhập không tính vào chi theo category', () => {
    const s = summarizeMonth(entries, '2026-11');
    expect(s.expenseByCategory.SALARY).toBeUndefined();
  });

  it('chi nhiều hơn thu -> net âm', () => {
    const s = summarizeMonth(
      [entry(1_000_000, 'SALARY', '2026-11-01T10:00:00+07:00', 'INCOME'), entry(1_500_000, 'SHOPPING', '2026-11-02T10:00:00+07:00')],
      '2026-11',
    );
    expect(s.net).toBe(-500_000);
  });

  it('tháng không có giao dịch', () => {
    const s = summarizeMonth(entries, '2025-01');
    expect(s.totalExpense).toBe(0);
    expect(s.totalIncome).toBe(0);
    expect(s.transactionCount).toBe(0);
    expect(s.expenseByCategory).toEqual({});
  });

  it('báo lỗi khi tổng vượt giới hạn an toàn thay vì tính sai', () => {
    const huge = Number.MAX_SAFE_INTEGER - 10;
    const rows = [entry(huge, 'OTHER', '2026-11-01T10:00:00+07:00'), entry(100, 'OTHER', '2026-11-02T10:00:00+07:00')];
    expect(() => summarizeMonth(rows, '2026-11')).toThrow(MoneyOverflowError);
  });
});
