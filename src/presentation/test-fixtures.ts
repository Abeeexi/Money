import { MonthlyInsight } from '../ai/ai.service';
import { InsightContext } from '../ai/ai.types';
import { generateRuleInsights } from '../ai/rule-insights';
import { studentContext } from '../ai/test-fixtures';
import { PresentationInput } from './presentation.types';

/**
 * Dựng PresentationInput nhất quán từ một InsightContext (mặc định: sinh viên, thu 5tr,
 * chi 4,3tr, mục tiêu tiết kiệm 1tr, vượt ngân sách ăn uống, sắp chạm đi lại).
 */
export function presentationInput(
  ctxOverrides: Partial<InsightContext> = {},
  extra: Partial<Pick<PresentationInput, 'name'>> & { insight?: Partial<MonthlyInsight> } = {},
): PresentationInput {
  const ctx = studentContext(ctxOverrides);
  const insight: MonthlyInsight = {
    month: ctx.month,
    persona: ctx.persona,
    generatedBy: 'mock',
    ...generateRuleInsights(ctx),
    report: { summary: ctx.summary, budgets: ctx.budgets, uncategorizedCount: 0 },
    ...extra.insight,
  };
  return {
    insight,
    name: extra.name === undefined ? 'An' : extra.name,
    monthlyIncome: ctx.monthlyIncome,
    monthlySavingGoal: ctx.monthlySavingGoal,
  };
}
