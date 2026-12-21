import { percentOf } from '../ai/format';
import { CATEGORY_LABEL } from '../ai/labels';
import { Category } from '../data/transaction.types';
import { PERSONA_STYLE } from './persona-style';
import {
  BreakdownCard,
  BudgetsCard,
  CardType,
  DashboardCard,
  HeadlineCard,
  PresentationInput,
  RecommendationsCard,
  SavingGoalCard,
  SummaryCard,
} from './presentation.types';
import { capitalize, comparisonIncome, money, overallTone, savingProgress, STATUS_TONE } from './shared';

// Thẻ dashboard dạng JSON để client (web/app) tự vẽ. Không có thẻ nào khi không có dữ liệu
// tương ứng (vd chưa đặt ngân sách -> không có thẻ budgets). Thứ tự thẻ theo persona.

const label = (c: Category) => capitalize(CATEGORY_LABEL[c]);

function headlineCard(input: PresentationInput): HeadlineCard {
  return { type: 'headline', tone: overallTone(input), text: input.insight.headline, insights: input.insight.insights };
}

function summaryCard(input: PresentationInput): SummaryCard {
  const { summary } = input.insight.report;
  const income = comparisonIncome(input);
  return {
    type: 'summary',
    title: 'Tổng quan tháng',
    income: money(summary.totalIncome),
    expense: money(summary.totalExpense),
    saved: money(summary.totalSaved),
    net: money(summary.net),
    spentPercentOfIncome: income > 0 ? percentOf(summary.totalExpense, income) : null,
  };
}

function budgetsCard(input: PresentationInput): BudgetsCard | null {
  const { budgets } = input.insight.report;
  if (budgets.length === 0) return null;
  return {
    type: 'budgets',
    title: 'Ngân sách',
    items: budgets.map((b) => ({
      category: b.category,
      label: label(b.category),
      spent: money(b.spent),
      limit: money(b.limit),
      remaining: money(b.remaining),
      percentUsed: b.percentUsed,
      progress: Math.min(b.percentUsed, 100),
      status: b.status,
      tone: STATUS_TONE[b.status],
    })),
  };
}

function breakdownCard(input: PresentationInput): BreakdownCard | null {
  const { summary } = input.insight.report;
  const entries = (Object.entries(summary.expenseByCategory) as [Category, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return null;
  return {
    type: 'breakdown',
    title: 'Tiền đi đâu',
    items: entries.map(([category, amount]) => ({
      category,
      label: label(category),
      amount: money(amount),
      percent: percentOf(amount, summary.totalExpense),
    })),
  };
}

function savingGoalCard(input: PresentationInput): SavingGoalCard | null {
  const s = savingProgress(input);
  if (!s) return null;
  return {
    type: 'saving_goal',
    title: 'Mục tiêu tiết kiệm',
    target: money(s.target),
    saved: money(s.saved),
    percent: s.percent,
    progress: Math.min(s.percent, 100),
    achieved: s.achieved,
    estimated: s.estimated,
    tone: s.achieved ? 'ok' : s.percent >= 50 ? 'warning' : 'danger',
  };
}

function recommendationsCard(input: PresentationInput): RecommendationsCard | null {
  const items = input.insight.recommendations;
  return items.length === 0 ? null : { type: 'recommendations', title: 'Gợi ý cho bạn', items };
}

const BUILDERS: Record<CardType, (input: PresentationInput) => DashboardCard | null> = {
  headline: headlineCard,
  summary: summaryCard,
  budgets: budgetsCard,
  breakdown: breakdownCard,
  saving_goal: savingGoalCard,
  recommendations: recommendationsCard,
};

export function renderDashboard(input: PresentationInput): DashboardCard[] {
  return PERSONA_STYLE[input.insight.persona].cardOrder
    .map((type) => BUILDERS[type](input))
    .filter((card): card is DashboardCard => card !== null);
}
