import { Injectable } from '@nestjs/common';
import { BudgetStore } from '../data/budget.store';
import { StoredTransaction, TransactionStore } from '../data/transaction.store';
import { checkBudgets } from './budget-check';
import { applyKeywordRules } from './classify-by-keywords';
import { BudgetAlert, MonthKey, MonthlySummary } from './logic.types';
import { monthRange } from './month.util';
import { summarizeMonth } from './summarize';

/** Nhận danh sách giao dịch, trả về danh sách đã (có thể) được gán category. */
export type Classifier = (entries: StoredTransaction[]) => Promise<StoredTransaction[]>;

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

  /**
   * @param options.classify  Bước phân loại bổ sung sau rule từ khóa (vd lớp ai/ truyền vào).
   *                          Lớp logic không phụ thuộc ai/ — chỉ nhận một hàm.
   */
  async getReport(
    userId: string,
    month: MonthKey,
    options: { classify?: Classifier } = {},
  ): Promise<MonthlyReport> {
    const { start, end } = monthRange(month); // validate tháng trước khi gọi DB
    const [rows, limits] = await Promise.all([
      this.transactions.findByUserInRange(userId, start, end),
      this.budgets.findByUser(userId),
    ]);

    // Phân loại tạm trong bộ nhớ để báo cáo chính xác hơn; không ghi lại DB ở feature này.
    let entries: StoredTransaction[] = applyKeywordRules(rows).entries;
    if (options.classify) entries = await options.classify(entries);
    const summary = summarizeMonth(entries, month);

    return {
      summary,
      budgets: checkBudgets(summary, limits),
      uncategorizedCount: entries.filter((e) => e.category === 'UNCATEGORIZED').length,
    };
  }
}
