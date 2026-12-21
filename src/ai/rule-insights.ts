import { Category } from '../data/transaction.types';
import { InsightContext, InsightResult } from './ai.types';
import { formatVnd, percentOf } from './format';
import { CATEGORY_LABEL } from './labels';
import { PERSONA_TIPS } from './persona-tips';
import { INSIGHT_LIMITS } from './prompts';
import { savedThisMonth } from '../logic/saving';

// Sinh nhận xét bằng rule, không gọi model. Dùng cho: (1) MockAiProvider, (2) fallback khi AI lỗi.
// Mọi câu đều dựa trên số liệu thật của user + persona, không có câu chung chung.

const label = (c: Category) => CATEGORY_LABEL[c];
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const monthLabel = (m: string) => `${m.slice(5, 7)}/${m.slice(0, 4)}`;

/** Category chi nhiều nhất trước. */
function rankedExpenses(ctx: InsightContext): [Category, number][] {
  return (Object.entries(ctx.summary.expenseByCategory) as [Category, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
}

/**
 * Thu nhập để so sánh: ưu tiên thu thực tế trong tháng, không có thì lấy thu nhập khai trong profile.
 * Trả về 0 nếu không biết. Dùng chung với lớp presentation để hai nơi luôn khớp số.
 */
export function incomeForComparison(totalIncome: number, profileIncome: number | null): number {
  return totalIncome > 0 ? totalIncome : (profileIncome ?? 0);
}

function referenceIncome(ctx: InsightContext): number {
  return incomeForComparison(ctx.summary.totalIncome, ctx.monthlyIncome);
}

export function buildHeadline(ctx: InsightContext): string {
  const { summary, budgets } = ctx;
  const when = `tháng ${monthLabel(ctx.month)}`;
  if (summary.transactionCount === 0) return `Chưa có giao dịch nào trong ${when} để phân tích.`;

  const income = referenceIncome(ctx);
  if (income > 0 && summary.totalExpense > income) {
    return `Đáng lo: ${when} bạn đã chi ${formatVnd(summary.totalExpense)}, nhiều hơn thu nhập ${formatVnd(summary.totalExpense - income)}.`;
  }
  const exceeded = budgets.filter((b) => b.status === 'EXCEEDED');
  if (exceeded.length > 0) {
    return `Cần chú ý: bạn đã vượt ngân sách ${exceeded.map((b) => label(b.category)).join(', ')} trong ${when}.`;
  }
  const warning = budgets.filter((b) => b.status === 'WARNING');
  if (warning.length > 0) {
    const w = warning[0];
    return `Sắp chạm hạn mức: ${label(w.category)} đã dùng ${w.percentUsed}% ngân sách ${when}.`;
  }
  return `Ổn: chi tiêu ${when} đang trong tầm kiểm soát, tổng chi ${formatVnd(summary.totalExpense)}.`;
}

export function buildInsights(ctx: InsightContext): string[] {
  const { summary } = ctx;
  if (summary.transactionCount === 0) return ['Thêm giao dịch để nhận phân tích chi tiêu.'];

  const out: string[] = [];
  const ranked = rankedExpenses(ctx);

  if (ranked.length > 0) {
    const [topCat, topAmt] = ranked[0];
    out.push(
      `Tổng chi ${formatVnd(summary.totalExpense)}, nhiều nhất là ${label(topCat)} ` +
        `${formatVnd(topAmt)} (${percentOf(topAmt, summary.totalExpense)}% tổng chi).`,
    );
  }

  const income = referenceIncome(ctx);
  if (income > 0) {
    out.push(`Bạn đã chi ${percentOf(summary.totalExpense, income)}% thu nhập ${formatVnd(income)}.`);
  }

  const goal = ctx.monthlySavingGoal;
  const saved = goal ? savedThisMonth(summary) : null;
  // Chỉ nhắc mục tiêu khi có số liệu (đã ghi để dành hoặc đã có tiền vào), tránh nói "để dành 0đ" vô căn cứ
  if (goal && saved && (saved.amount > 0 || saved.estimated)) {
    if (saved.estimated) {
      out.push(
        saved.amount >= goal
          ? `Bạn để dành được ${formatVnd(saved.amount)}, đạt mục tiêu tiết kiệm ${formatVnd(goal)}.`
          : `Còn thiếu ${formatVnd(goal - saved.amount)} để đạt mục tiêu tiết kiệm ${formatVnd(goal)}.`,
      );
    } else {
      out.push(
        saved.amount >= goal
          ? `Bạn đã để dành ${formatVnd(saved.amount)}, đạt mục tiêu tiết kiệm ${formatVnd(goal)}.`
          : `Bạn đã để dành ${formatVnd(saved.amount)}, còn thiếu ${formatVnd(goal - saved.amount)} để đạt mục tiêu ${formatVnd(goal)}.`,
      );
    }
  }

  for (const b of ctx.budgets.filter((x) => x.status === 'EXCEEDED')) {
    out.push(
      `${capitalize(label(b.category))}: đã chi ${formatVnd(b.spent)} trên hạn mức ${formatVnd(b.limit)}, vượt ${formatVnd(b.spent - b.limit)}.`,
    );
  }

  const unknown = summary.expenseByCategory.UNCATEGORIZED;
  if (unknown) out.push(`Có ${formatVnd(unknown)} chi tiêu chưa phân loại được.`);

  return out.slice(0, INSIGHT_LIMITS.maxItems);
}

export function buildRecommendations(ctx: InsightContext): string[] {
  const tips = PERSONA_TIPS[ctx.persona];
  if (ctx.summary.transactionCount === 0) return [tips.SAVING];

  // Ưu tiên: nhóm đã vượt -> sắp chạm -> nhóm chi nhiều nhất
  const focus: Category[] = [];
  const add = (c: Category) => !focus.includes(c) && focus.push(c);
  ctx.budgets.filter((b) => b.status === 'EXCEEDED').forEach((b) => add(b.category));
  ctx.budgets.filter((b) => b.status === 'WARNING').forEach((b) => add(b.category));
  const ranked = rankedExpenses(ctx);
  if (focus.length === 0 && ranked.length > 0) add(ranked[0][0]);

  const out: string[] = [];
  for (const c of focus) {
    const tip = tips[c];
    if (tip && !out.includes(tip)) out.push(tip);
    if (out.length === 3) break;
  }

  if (ctx.budgets.length === 0 && ranked.length > 0) {
    out.push(`Đặt ngân sách cho nhóm ${label(ranked[0][0])} để được cảnh báo khi chi gần chạm hạn mức.`);
  }
  out.push(tips.SAVING);
  return out.slice(0, INSIGHT_LIMITS.maxItems);
}

export function generateRuleInsights(ctx: InsightContext): InsightResult {
  return {
    headline: buildHeadline(ctx),
    insights: buildInsights(ctx),
    recommendations: buildRecommendations(ctx),
  };
}
