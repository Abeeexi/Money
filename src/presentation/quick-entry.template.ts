import { formatVnd } from '../ai/format';
import { CATEGORY_LABEL } from '../ai/labels';
import { QuickAddResult } from '../logic/transaction.service';
import { capitalize, monthLabel } from './shared';

const VN_OFFSET_MS = 7 * 3600 * 1000;
const DAY_MS = 24 * 3600 * 1000;

/** Số ngày lịch (giờ VN) từ `date` tới `now`: 0 = hôm nay, 1 = hôm qua... */
function daysAgo(date: Date, now: Date): number {
  const day = (d: Date) => Math.floor((d.getTime() + VN_OFFSET_MS) / DAY_MS);
  return day(now) - day(date);
}

export function dayLabel(date: Date, now: Date): string {
  const n = daysAgo(date, now);
  if (n === 0) return 'hôm nay';
  if (n === 1) return 'hôm qua';
  if (n === 2) return 'hôm kia';
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  const pad = (x: number) => String(x).padStart(2, '0');
  return `ngày ${pad(vn.getUTCDate())}/${pad(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`;
}

/** Câu trợ lý trả lời sau khi ghi nhanh một giao dịch. */
export function renderQuickAddReply(result: QuickAddResult, now: Date): string {
  const { transaction: t, budget, month } = result;
  const amount = formatVnd(t.amount);
  const label = CATEGORY_LABEL[t.category];
  const when = dayLabel(t.occurredAt, now);

  const sentences: string[] = [];
  if (t.direction === 'INCOME') {
    sentences.push(`Đã ghi khoản thu ${amount} (${label}), ${when}.`);
  } else if (t.category === 'UNCATEGORIZED') {
    sentences.push(`Đã ghi ${amount}, ${when}. Mình chưa đoán được nhóm, bạn chọn giúp nhé.`);
  } else {
    sentences.push(`Đã ghi ${amount} vào ${label}, ${when}.`);
  }

  if (budget && t.direction === 'EXPENSE') {
    const name = capitalize(label);
    if (budget.status === 'EXCEEDED') {
      sentences.push(
        `${name} tháng ${monthLabel(month)} giờ là ${formatVnd(budget.spent)}, vượt hạn mức ${formatVnd(budget.spent - budget.limit)}.`,
      );
    } else if (budget.status === 'WARNING') {
      sentences.push(`${name} đã dùng ${budget.percentUsed}% hạn mức, còn ${formatVnd(budget.remaining)}.`);
    } else {
      sentences.push(`Còn ${formatVnd(budget.remaining)} trong hạn mức ${label}.`);
    }
  }
  return sentences.join(' ');
}
