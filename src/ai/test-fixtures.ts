import { InsightContext } from './ai.types';

/** Context mẫu cho test: sinh viên, vượt ngân sách ăn uống, sắp chạm đi lại. */
export function studentContext(overrides: Partial<InsightContext> = {}): InsightContext {
  return {
    month: '2026-11',
    persona: 'STUDENT',
    monthlyIncome: 5_000_000,
    monthlySavingGoal: 1_000_000,
    summary: {
      month: '2026-11',
      totalIncome: 5_000_000,
      totalExpense: 4_300_000,
      totalSaved: 0,
      net: 700_000,
      expenseByCategory: { FOOD: 2_100_000, TRANSPORT: 850_000, HOUSING: 1_200_000, UNCATEGORIZED: 150_000 },
      transactionCount: 20,
    },
    budgets: [
      { category: 'FOOD', spent: 2_100_000, limit: 2_000_000, remaining: -100_000, percentUsed: 105, status: 'EXCEEDED' },
      { category: 'TRANSPORT', spent: 850_000, limit: 1_000_000, remaining: 150_000, percentUsed: 85, status: 'WARNING' },
    ],
    ...overrides,
  };
}
