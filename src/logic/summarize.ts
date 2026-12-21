import { LedgerEntry, MonthKey, MonthlySummary } from './logic.types';
import { monthKeyOf } from './month.util';
import { addMoney } from './money.util';

/** Tổng hợp thu/chi của một tháng (giờ VN). Giao dịch ngoài tháng bị bỏ qua. */
export function summarizeMonth(entries: LedgerEntry[], month: MonthKey): MonthlySummary {
  const summary: MonthlySummary = {
    month,
    totalExpense: 0,
    totalIncome: 0,
    totalSaved: 0,
    net: 0,
    expenseByCategory: {},
    transactionCount: 0,
  };

  for (const e of entries) {
    if (monthKeyOf(e.occurredAt) !== month) continue;
    summary.transactionCount++;

    if (e.direction === 'INCOME') {
      summary.totalIncome = addMoney(summary.totalIncome, e.amount);
    } else if (e.category === 'SAVING') {
      // Để dành là chuyển tiền sang chỗ khác, không phải tiêu: không tính vào tổng chi
      summary.totalSaved = addMoney(summary.totalSaved, e.amount);
    } else {
      summary.totalExpense = addMoney(summary.totalExpense, e.amount);
      summary.expenseByCategory[e.category] = addMoney(
        summary.expenseByCategory[e.category] ?? 0,
        e.amount,
      );
    }
  }

  summary.net = summary.totalIncome - summary.totalExpense - summary.totalSaved;
  return summary;
}
