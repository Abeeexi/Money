import { MonthlySummary } from './logic.types';

export interface SavedThisMonth {
  /** Số tiền đã để dành trong tháng (đồng, >= 0). */
  amount: number;
  /** true = chưa ghi khoản để dành nào, đang ước tính bằng thu - chi. */
  estimated: boolean;
}

/**
 * Tiền để dành trong tháng.
 * - Có ghi khoản để dành (nhóm SAVING) -> tổng các khoản đó.
 * - Chưa ghi nhưng tháng này đã có tiền vào -> ước tính = tiền vào - chi tiêu.
 * - Chưa có gì -> 0. Không ước tính từ thu nhập khai trong hồ sơ, vì đầu tháng chưa chi gì
 *   thì sẽ báo nhầm "đã đạt mục tiêu".
 */
export function savedThisMonth(summary: MonthlySummary): SavedThisMonth {
  if (summary.totalSaved > 0) return { amount: summary.totalSaved, estimated: false };
  if (summary.totalIncome > 0) {
    return { amount: Math.max(summary.totalIncome - summary.totalExpense, 0), estimated: true };
  }
  return { amount: 0, estimated: false };
}
