import { formatVnd } from '../ai/format';
import { CATEGORY_LABEL } from '../ai/labels';
import { PERSONA_STYLE } from './persona-style';
import { PresentationInput } from './presentation.types';
import { capitalize, monthLabel, overallTone, savingProgress, STATUS_TONE, TONE_ICON } from './shared';

// Tin nhắn chat: ngắn, đọc trên điện thoại trong vài giây.
// Cấu trúc: chào -> headline -> 1-4 dòng số liệu -> 1 lời khuyên -> kết.

export const CHAT_MAX_BUDGET_LINES = 3;
export const CHAT_MAX_LENGTH = 1000;

export function renderChat(input: PresentationInput): string {
  const { insight } = input;
  const { summary, budgets } = insight.report;
  const style = PERSONA_STYLE[insight.persona];
  const name = input.name?.trim() || 'bạn';

  const blocks: string[] = [
    style.greeting(name, monthLabel(insight.month)),
    `${TONE_ICON[overallTone(input)]} ${insight.headline}`,
  ];

  if (summary.transactionCount > 0) {
    const lines: string[] = [
      summary.totalIncome > 0
        ? `• Đã chi ${formatVnd(summary.totalExpense)}, thu ${formatVnd(summary.totalIncome)}`
        : `• Đã chi ${formatVnd(summary.totalExpense)}`,
    ];

    const flagged = budgets.filter((b) => b.status !== 'OK').slice(0, CHAT_MAX_BUDGET_LINES);
    for (const b of flagged) {
      lines.push(
        `• ${TONE_ICON[STATUS_TONE[b.status]]} ${capitalize(CATEGORY_LABEL[b.category])}: ` +
          `${formatVnd(b.spent)} / ${formatVnd(b.limit)} (${b.percentUsed}%)`,
      );
    }
    if (budgets.length > 0 && flagged.length === 0) lines.push('• ✅ Tất cả ngân sách đều trong hạn mức');

    // Người tiết kiệm luôn thấy tiến độ mục tiêu trong chat
    const saving = savingProgress(input);
    if (insight.persona === 'SAVER' && saving) {
      lines.push(
        `• 🎯 Tiết kiệm: ${formatVnd(saving.saved)} / ${formatVnd(saving.target)} (${saving.percent}%)` +
          (saving.achieved ? ' — đã đạt mục tiêu' : ''),
      );
    }
    blocks.push(lines.join('\n'));
  }

  if (insight.recommendations.length > 0) blocks.push(`💡 ${insight.recommendations[0]}`);
  blocks.push(style.closing);

  return truncate(blocks.join('\n\n'), CHAT_MAX_LENGTH);
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
