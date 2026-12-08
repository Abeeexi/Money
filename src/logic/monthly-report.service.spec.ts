import { BudgetStore, StoredBudget } from '../data/budget.store';
import { StoredTransaction, TransactionRecord } from '../data/transaction.store';
import { InMemoryTransactionStore } from '../testing/in-memory.stores';
import { MonthKeyError } from './month.util';
import { MonthlyReportService } from './monthly-report.service';
import { entry } from './test-helpers';

/** Store trong bộ nhớ (user "u1") có ghi lại các lần truy vấn. */
class FakeTransactionStore extends InMemoryTransactionStore {
  calls: { start: Date; end: Date }[] = [];
  constructor(entries: StoredTransaction[]) {
    super();
    this.rows = entries.map((e) => ({ ...e, userId: 'u1', externalId: null, rawCategory: null, source: 'MANUAL' }));
  }
  async findByUserInRange(userId: string, start: Date, end: Date): Promise<TransactionRecord[]> {
    this.calls.push({ start, end });
    return super.findByUserInRange(userId, start, end);
  }
}

class FakeBudgetStore extends BudgetStore {
  constructor(private budgets: StoredBudget[]) {
    super();
  }
  async findByUser(): Promise<StoredBudget[]> {
    return this.budgets;
  }
  async upsert(_u: string, b: StoredBudget): Promise<StoredBudget> {
    return b;
  }
  async remove(): Promise<boolean> {
    return false;
  }
}

describe('MonthlyReportService', () => {
  const rows = [
    entry(12_000_000, 'SALARY', '2026-11-05T09:00:00+07:00', 'INCOME', 'Lương T10'),
    entry(1_500_000, 'FOOD', '2026-11-03T12:00:00+07:00', 'EXPENSE', 'Đi chợ'),
    entry(700_000, 'UNCATEGORIZED', '2026-11-10T12:00:00+07:00', 'EXPENSE', 'GrabFood tối'), // rule -> FOOD
    entry(850_000, 'UNCATEGORIZED', '2026-11-12T08:00:00+07:00', 'EXPENSE', 'Grab đi làm cả tuần'), // -> TRANSPORT
    entry(200_000, 'UNCATEGORIZED', '2026-11-15T08:00:00+07:00', 'EXPENSE', 'linh tinh'), // không đoán được
    entry(9_999_000, 'FOOD', '2026-10-31T22:00:00+07:00'), // tháng 10 -> không tính
  ];

  const service = new MonthlyReportService(
    new FakeTransactionStore(rows),
    new FakeBudgetStore([
      { category: 'FOOD', monthlyLimit: 2_000_000 },
      { category: 'TRANSPORT', monthlyLimit: 1_000_000 },
      { category: 'ENTERTAINMENT', monthlyLimit: 500_000 },
    ]),
  );

  it('ghép tổng hợp + phân loại rule + kiểm tra ngân sách', async () => {
    const report = await service.getReport('u1', '2026-11');

    expect(report.summary.totalIncome).toBe(12_000_000);
    expect(report.summary.totalExpense).toBe(3_250_000);
    expect(report.summary.expenseByCategory).toEqual({
      FOOD: 2_200_000,
      TRANSPORT: 850_000,
      UNCATEGORIZED: 200_000,
    });
    expect(report.uncategorizedCount).toBe(1);
    expect(report.budgets.map((b) => [b.category, b.status, b.percentUsed])).toEqual([
      ['FOOD', 'EXCEEDED', 110],
      ['TRANSPORT', 'WARNING', 85],
      ['ENTERTAINMENT', 'OK', 0],
    ]);
  });

  it('báo lỗi tháng sai định dạng trước khi truy vấn DB', async () => {
    const store = new FakeTransactionStore([]);
    const s = new MonthlyReportService(store, new FakeBudgetStore([]));
    await expect(s.getReport('u1', '2026/11')).rejects.toThrow(MonthKeyError);
    expect(store.calls).toHaveLength(0);
  });
});
