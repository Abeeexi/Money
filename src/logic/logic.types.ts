import { Category, TransactionDirection } from '../data/transaction.types';

/** Phần giao dịch mà rule engine cần. Số tiền: số nguyên dương (đồng). */
export interface LedgerEntry {
  amount: number;
  direction: TransactionDirection;
  category: Category;
  description: string | null;
  occurredAt: Date;
}

export interface BudgetLimit {
  category: Category;
  /** Hạn mức mỗi tháng (đồng), > 0. */
  monthlyLimit: number;
}

/** Chuỗi "YYYY-MM" theo giờ Việt Nam. */
export type MonthKey = string;

export interface MonthlySummary {
  month: MonthKey;
  totalExpense: number;
  totalIncome: number;
  /** Tổng các khoản để dành (nhóm SAVING). Không nằm trong totalExpense. */
  totalSaved: number;
  /** Thu - chi - để dành (tiền còn lại), có thể âm. */
  net: number;
  /** Tổng CHI theo category (chỉ category có phát sinh). */
  expenseByCategory: Partial<Record<Category, number>>;
  transactionCount: number;
}

export type BudgetStatus = 'OK' | 'WARNING' | 'EXCEEDED';

export interface BudgetAlert {
  category: Category;
  spent: number;
  limit: number;
  /** limit - spent, âm nếu đã vượt. */
  remaining: number;
  /** Phần trăm đã dùng, làm tròn xuống (để hiển thị). */
  percentUsed: number;
  status: BudgetStatus;
}
