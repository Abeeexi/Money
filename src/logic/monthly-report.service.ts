import { Injectable } from '@nestjs/common';
import { BudgetStore } from '../data/budget.store';
import { TransactionStore } from '../data/transaction.store';
import { checkBudgets } from './budget-check';
import { applyKeywordRules } from './classify-by-keywords';
import { BudgetAlert, MonthKey, MonthlySummary } from './logic.types';
import { monthRange } from './month.util';
import { summarizeMonth } from './summarize';

export interface MonthlyReport {
  summary: MonthlySummary;
  /** Đã sắp xếp: vượt -> cảnh báo -> OK. */
  budgets: BudgetAlert[];
  /** Số giao dịch rule chưa phân loại được (sẽ chuyển cho lớp ai/). */
  uncategorizedCount: number;
}

@Injectable()
export class MonthlyReportService {
  constructor(
    private readonly transactions: TransactionStore,
    private readonly budgets: BudgetStore,
  ) {}

  async getReport(userId: string, month: MonthKey): Promise<MonthlyReport> {
    const { start, end } = monthRange(month); // validate tháng trước khi gọi DB
    const [rows, limits] = await Promise.all([
      this.transactions.findByUserInRange(userId, start, end),
      this.budgets.findByUser(userId),
    ]);

    // Phân loại tạm trong bộ nhớ để báo cáo chính xác hơn; không ghi lại DB ở feature này.
    const { entries, stillUncategorized } = applyKeywordRules(rows);
    const summary = summarizeMonth(entries, month);

    return {
      summary,
      budgets: checkBudgets(summary, limits),
      uncategorizedCount: stillUncategorized,
    };
  }
}
