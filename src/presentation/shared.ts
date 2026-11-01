import { formatVnd, percentOf } from '../ai/format';
import { incomeForComparison } from '../ai/rule-insights';
import { BudgetStatus } from '../logic/logic.types';
import { Money, PresentationInput, Tone } from './presentation.types';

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
}

/** Tiến độ tiết kiệm; null nếu user chưa đặt mục tiêu hoặc không biết thu nhập. */
export function savingProgress(input: PresentationInput): SavingProgress | null {
  const target = input.monthlySavingGoal;
  const income = comparisonIncome(input);
  if (!target || income <= 0) return null;
  const saved = Math.max(income - input.insight.report.summary.totalExpense, 0);
  return { target, saved, percent: percentOf(saved, target), achieved: saved >= target };
}
