import { BudgetAlert } from '../logic/logic.types';
import { QuickAddResult } from '../logic/transaction.service';
import { dayLabel, renderQuickAddReply } from './quick-entry.template';

const NOW = new Date('2026-11-02T10:00:00+07:00');

function result(over: Partial<QuickAddResult['transaction']> = {}, budget: BudgetAlert | null = null): QuickAddResult {
  return {
    month: '2026-11',
    budget,
    transaction: {
      id: 'x', amount: 45_000, direction: 'EXPENSE', category: 'FOOD', description: 'cơm tấm',
      occurredAt: NOW, source: 'MANUAL', suggestedCategory: null, ...over,
    },
  };
}
const budget = (spent: number, limit: number, status: BudgetAlert['status'], percentUsed: number): BudgetAlert => ({
  category: 'FOOD', spent, limit, remaining: limit - spent, percentUsed, status,
});

describe('renderQuickAddReply', () => {
  it('chi, vượt ngân sách', () => {
    expect(renderQuickAddReply(result({}, budget(2_145_000, 2_000_000, 'EXCEEDED', 107)), NOW)).toBe(
      'Đã ghi 45.000đ vào ăn uống, hôm nay. Ăn uống tháng 11/2026 giờ là 2.145.000đ, vượt hạn mức 145.000đ.',
    );
  });

  it('chi, sắp chạm và còn trong hạn mức', () => {
    expect(renderQuickAddReply(result({}, budget(850_000, 1_000_000, 'WARNING', 85)), NOW)).toBe(
      'Đã ghi 45.000đ vào ăn uống, hôm nay. Ăn uống đã dùng 85% hạn mức, còn 150.000đ.',
    );
    expect(renderQuickAddReply(result({}, budget(300_000, 1_000_000, 'OK', 30)), NOW)).toBe(
      'Đã ghi 45.000đ vào ăn uống, hôm nay. Còn 700.000đ trong hạn mức ăn uống.',
    );
  });

  it('chưa đoán được nhóm', () => {
    expect(renderQuickAddReply(result({ category: 'UNCATEGORIZED' }), NOW)).toBe(
      'Đã ghi 45.000đ, hôm nay. Mình chưa đoán được nhóm, bạn chọn giúp nhé.',
    );
  });

  it('khoản thu không kèm câu ngân sách', () => {
    expect(
      renderQuickAddReply(result({ amount: 5_000_000, direction: 'INCOME', category: 'SALARY' }, null), NOW),
    ).toBe('Đã ghi khoản thu 5.000.000đ (lương/thu nhập), hôm nay.');
  });
});

describe('dayLabel (giờ Việt Nam)', () => {
  it.each([
    ['2026-11-02T00:10:00+07:00', 'hôm nay'],
    ['2026-11-01T23:59:00+07:00', 'hôm qua'],
    ['2026-10-31T12:00:00+07:00', 'hôm kia'],
    ['2026-10-28T12:00:00+07:00', 'ngày 28/10/2026'],
  ])('%s -> %s', (at, expected) => {
    expect(dayLabel(new Date(at), NOW)).toBe(expected);
  });
});
