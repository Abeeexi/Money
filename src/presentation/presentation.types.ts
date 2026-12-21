import { MonthlyInsight } from '../ai/ai.service';
import { Category } from '../data/transaction.types';
import { BudgetStatus } from '../logic/logic.types';

/** Đầu vào của mọi template: kết quả phân tích + thông tin hiển thị của user. */
export interface PresentationInput {
  insight: MonthlyInsight;
  /** Tên để chào; null -> "bạn". Chỉ dùng ở lớp hiển thị, không gửi cho AI. */
  name: string | null;
  monthlyIncome: number | null;
  monthlySavingGoal: number | null;
}

/** Gợi ý màu/mức độ cho client: danger = đỏ, warning = vàng, ok = xanh, neutral = xám. */
export type Tone = 'danger' | 'warning' | 'ok' | 'neutral';

/** Số tiền kèm chuỗi hiển thị sẵn, để mọi client hiển thị giống nhau. */
export interface Money {
  amount: number;
  display: string;
}

export interface HeadlineCard {
  type: 'headline';
  tone: Tone;
  text: string;
  insights: string[];
}

export interface SummaryCard {
  type: 'summary';
  title: string;
  income: Money;
  expense: Money;
  /** Tổng khoản để dành trong tháng (nhóm SAVING), không nằm trong expense. */
  saved: Money;
  net: Money;
  /** % thu nhập đã chi; null nếu không biết thu nhập. */
  spentPercentOfIncome: number | null;
}

export interface BudgetItem {
  category: Category;
  label: string;
  spent: Money;
  limit: Money;
  remaining: Money;
  percentUsed: number;
  /** 0-100, dùng để vẽ thanh tiến độ (đã chặn trần 100). */
  progress: number;
  status: BudgetStatus;
  tone: Tone;
}

export interface BudgetsCard {
  type: 'budgets';
  title: string;
  items: BudgetItem[];
}

export interface BreakdownCard {
  type: 'breakdown';
  title: string;
  items: { category: Category; label: string; amount: Money; percent: number }[];
}

export interface SavingGoalCard {
  type: 'saving_goal';
  title: string;
  target: Money;
  saved: Money;
  /** % mục tiêu đã đạt (có thể > 100). */
  percent: number;
  progress: number;
  achieved: boolean;
  /** true = chưa ghi khoản để dành nào, "saved" đang ước tính bằng thu - chi. */
  estimated: boolean;
  tone: Tone;
}

export interface RecommendationsCard {
  type: 'recommendations';
  title: string;
  items: string[];
}

export type DashboardCard =
  | HeadlineCard
  | SummaryCard
  | BudgetsCard
  | BreakdownCard
  | SavingGoalCard
  | RecommendationsCard;

export type CardType = DashboardCard['type'];
