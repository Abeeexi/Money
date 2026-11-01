import { Category, TransactionDirection } from '../data/transaction.types';
import { Persona } from '../data/user.store';
import { BudgetAlert, MonthKey, MonthlySummary } from '../logic/logic.types';

/** Toàn bộ context gửi cho AI khi sinh nhận xét. Cố ý KHÔNG có email/tên (thông tin cá nhân). */
export interface InsightContext {
  month: MonthKey;
  persona: Persona;
  monthlyIncome: number | null;
  monthlySavingGoal: number | null;
  summary: MonthlySummary;
  budgets: BudgetAlert[];
}

export interface InsightResult {
  /** Một câu tóm tắt: "tiền đi đâu, có đáng lo không". */
  headline: string;
  /** Nhận xét dựa trên số liệu. */
  insights: string[];
  /** Việc nên làm, phù hợp persona. */
  recommendations: string[];
}

/** Một giao dịch nhờ AI phân loại. `ref` để ghép kết quả, không lộ ID thật. */
export interface ClassificationItem {
  ref: number;
  description: string;
  amount: number;
  direction: TransactionDirection;
}

export interface ClassificationResult {
  ref: number;
  category: Category;
}

export type AiTask = 'insight' | 'classify';

/**
 * Yêu cầu gửi cho provider. Model thật dùng `system` + `user` (văn bản);
 * mock dùng `input` (dữ liệu có cấu trúc) để không phải đọc lại văn bản.
 */
export interface AiPrompt {
  task: AiTask;
  system: string;
  user: string;
  input: InsightContext | ClassificationItem[];
}
