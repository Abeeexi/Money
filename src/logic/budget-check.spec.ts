import { budgetStatus, checkBudgets } from './budget-check';
import { MonthlySummary } from './logic.types';

describe('budgetStatus (ngưỡng mặc định 80%)', () => {
  it.each([
    [0, 1_000_000, 'OK'],
    [799_999, 1_000_000, 'OK'],
    [800_000, 1_000_000, 'WARNING'], // đúng 80%
    [999_999, 1_000_000, 'WARNING'],
    [1_000_000, 1_000_000, 'WARNING'], // đúng 100%: chạm, chưa vượt
    [1_000_001, 1_000_000, 'EXCEEDED'],
    [5_000_000, 1_000_000, 'EXCEEDED'],
    // Hạn mức không chia hết: 80% của 333.333 = 266.666,4
    [266_666, 333_333, 'OK'],
    [266_667, 333_333, 'WARNING'],
  ])('chi %d / hạn mức %d -> %s', (spent, limit, expected) => {
    expect(budgetStatus(spent, limit)).toBe(expected);
  });

  it('nhận ngưỡng tùy chỉnh', () => {
    expect(budgetStatus(500_000, 1_000_000, 50)).toBe('WARNING');
    expect(budgetStatus(499_999, 1_000_000, 50)).toBe('OK');
  });
});

describe('checkBudgets', () => {
  const summary: MonthlySummary = {
    month: '2026-11',
    totalExpense: 0,
    totalIncome: 0,
    totalSaved: 0,
    net: 0,
    expenseByCategory: { FOOD: 2_400_000, TRANSPORT: 900_000, SHOPPING: 1_000_000, BILLS: 200_000 },
    transactionCount: 0,
  };

  const alerts = checkBudgets(summary, [
    { category: 'TRANSPORT', monthlyLimit: 1_000_000 }, // 90% -> WARNING
    { category: 'BILLS', monthlyLimit: 1_000_000 }, // 20% -> OK
    { category: 'FOOD', monthlyLimit: 2_000_000 }, // 120% -> EXCEEDED
    { category: 'SHOPPING', monthlyLimit: 1_200_000 }, // 83% -> WARNING
    { category: 'HEALTH', monthlyLimit: 500_000 }, // chưa chi -> OK
  ]);

  it('tính đúng chi, còn lại, % và trạng thái', () => {
    expect(alerts[0]).toEqual({
      category: 'FOOD',
      spent: 2_400_000,
      limit: 2_000_000,
      remaining: -400_000,
      percentUsed: 120,
      status: 'EXCEEDED',
    });
  });

  it('sắp xếp: vượt -> cảnh báo -> OK, cùng mức thì % cao trước', () => {
    expect(alerts.map((a) => a.category)).toEqual(['FOOD', 'TRANSPORT', 'SHOPPING', 'BILLS', 'HEALTH']);
  });

  it('category chưa chi tiêu có spent 0, OK', () => {
    const health = alerts.find((a) => a.category === 'HEALTH');
    expect(health).toEqual({
      category: 'HEALTH', spent: 0, limit: 500_000, remaining: 500_000, percentUsed: 0, status: 'OK',
    });
  });

  it('percentUsed làm tròn xuống', () => {
    expect(alerts.find((a) => a.category === 'SHOPPING')?.percentUsed).toBe(83);
  });

  it('category có chi nhưng chưa đặt ngân sách thì không có trong kết quả', () => {
    expect(checkBudgets(summary, [])).toEqual([]);
  });

  it.each([[0], [101], [79.5], [-1]])('từ chối ngưỡng %p', (p) => {
    expect(() => checkBudgets(summary, [], p)).toThrow(RangeError);
  });
});
