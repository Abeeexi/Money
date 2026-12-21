import { formatVnd, percentOf } from '../ai/format';
import { incomeForComparison } from '../ai/rule-insights';
import { BudgetStatus } from '../logic/logic.types';
import { Money, PresentationInput, Tone } from './presentation.types';
import { savedThisMonth } from '../logic/saving';

export const money = (amount: number): Money => ({ amount, display: formatVnd(amount) });

/** "2026-11" -> "11/2026" */
export const monthLabel = (month: string): string => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const STATUS_TONE: Record<BudgetStatus, Tone> = { EXCEEDED: 'danger', WARNING: 'warning', OK: 'ok' };

export const TONE_ICON: Record<Tone, string> = { danger: '🔴', warning: '🟡', ok: '✅', neutral: 'ℹ️' };

export function comparisonIncome(input: PresentationInput): number {
  return incomeForComparison(input.insight.report.summary.totalIncome, input.monthlyIncome);
}

/** Mức độ tổng thể của tháng — cùng thứ tự ưu tiên với headline của lớp ai. */
export function overallTone(input: PresentationInput): Tone {
  const { summary, budgets } = input.insight.report;
  if (summary.transactionCount === 0) return 'neutral';
  const income = comparisonIncome(input);
  if ((income > 0 && summary.totalExpense > income) || budgets.some((b) => b.status === 'EXCEEDED')) {
    return 'danger';
  }
  if (budgets.some((b) => b.status === 'WARNING')) return 'warning';
  return 'ok';
}

export interface SavingProgress {
  target: number;
  saved: number;
  percent: number;
  achieved: boolean;
  /** true = chưa ghi khoản để dành, đang ước tính bằng thu - chi. */
  estimated: boolean;
}

/**
 * Tiến độ tiết kiệm; null nếu user chưa đặt mục tiêu.
 * Có ghi khoản để dành (nhóm SAVING) thì tính theo các khoản đó; chưa ghi thì ước tính = tiền vào - chi.
 */
export function savingProgress(input: PresentationInput): SavingProgress | null {
  const target = input.monthlySavingGoal;
  if (!target) return null;
  const s = savedThisMonth(input.insight.report.summary);
  return {
    target,
    saved: s.amount,
    percent: percentOf(s.amount, target),
    achieved: s.amount >= target,
    estimated: s.estimated,
  };
}
