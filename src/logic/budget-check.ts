import { BudgetAlert, BudgetLimit, BudgetStatus, MonthlySummary } from './logic.types';

/** Ngưỡng "sắp chạm hạn mức", tính bằng phần trăm nguyên. */
export const DEFAULT_WARNING_PERCENT = 80;

const STATUS_ORDER: Record<BudgetStatus, number> = { EXCEEDED: 0, WARNING: 1, OK: 2 };

/**
 * Trạng thái một ngân sách. So sánh bằng số nguyên (không chia, không float):
 *   spent >  limit                 -> EXCEEDED (đã vượt)
 *   spent * 100 >= limit * warning -> WARNING  (từ 80% đến đúng 100%)
 *   còn lại                        -> OK
 */
export function budgetStatus(
  spent: number,
  limit: number,
  warningPercent = DEFAULT_WARNING_PERCENT,
): BudgetStatus {
  if (spent > limit) return 'EXCEEDED';
  if (spent * 100 >= limit * warningPercent) return 'WARNING';
  return 'OK';
}

/**
 * Đối chiếu chi tiêu tháng với từng ngân sách user đã đặt.
 * Kết quả sắp xếp: vượt trước, rồi cảnh báo, rồi OK; cùng mức thì % cao hơn đứng trước.
 * Category có chi tiêu nhưng chưa đặt ngân sách thì không nằm trong kết quả.
 */
export function checkBudgets(
  summary: MonthlySummary,
  budgets: BudgetLimit[],
  warningPercent = DEFAULT_WARNING_PERCENT,
): BudgetAlert[] {
  if (!Number.isInteger(warningPercent) || warningPercent <= 0 || warningPercent > 100) {
    throw new RangeError(`Ngưỡng cảnh báo phải là số nguyên 1-100, nhận: ${warningPercent}`);
  }

  return budgets
    .map((b): BudgetAlert => {
      const spent = summary.expenseByCategory[b.category] ?? 0;
      return {
        category: b.category,
        spent,
        limit: b.monthlyLimit,
        remaining: b.monthlyLimit - spent,
        percentUsed: Math.floor((spent * 100) / b.monthlyLimit),
        status: budgetStatus(spent, b.monthlyLimit, warningPercent),
      };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        b.spent * a.limit - a.spent * b.limit, // so sánh tỉ lệ spent/limit không dùng phép chia
    );
}
