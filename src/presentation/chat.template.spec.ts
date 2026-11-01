import { PERSONA_TIPS } from '../ai/persona-tips';
import { CHAT_MAX_LENGTH, renderChat } from './chat.template';
import { presentationInput } from './test-fixtures';

describe('renderChat', () => {
  it('sinh viên: giọng thân mật, headline, số liệu chính, ngân sách cần chú ý, 1 lời khuyên', () => {
    expect(renderChat(presentationInput())).toBe(
      [
        'Chào An 👋 Tổng kết tháng 11/2026 của bạn nè:',
        '🔴 Cần chú ý: bạn đã vượt ngân sách ăn uống trong tháng 11/2026.',
        [
          '• Đã chi 4.300.000đ, thu 5.000.000đ',
          '• 🔴 Ăn uống: 2.100.000đ / 2.000.000đ (105%)',
          '• 🟡 Đi lại: 850.000đ / 1.000.000đ (85%)',
        ].join('\n'),
        `💡 ${PERSONA_TIPS.STUDENT.FOOD}`,
        'Cố lên, tháng sau mình làm tốt hơn nha! 💪',
      ].join('\n\n'),
    );
  });

  it('công sở: lời chào/kết khác, lời khuyên dành cho công sở', () => {
    const text = renderChat(presentationInput({ persona: 'OFFICE_WORKER' }));
    expect(text.startsWith('Chào An, đây là tóm tắt tài chính tháng 11/2026:')).toBe(true);
    expect(text).toContain(`💡 ${PERSONA_TIPS.OFFICE_WORKER.FOOD}`);
    expect(text.endsWith('Chúc bạn một tháng làm việc hiệu quả.')).toBe(true);
  });

  it('người tiết kiệm: luôn có dòng tiến độ tiết kiệm', () => {
    const text = renderChat(presentationInput({ persona: 'SAVER' }));
    expect(text.startsWith('Chào An, báo cáo tiết kiệm tháng 11/2026:')).toBe(true);
    expect(text).toContain('• 🎯 Tiết kiệm: 700.000đ / 1.000.000đ (70%)');
  });

  it('các persona khác không có dòng tiết kiệm trong chat (giữ tin nhắn ngắn)', () => {
    expect(renderChat(presentationInput())).not.toContain('🎯');
  });

  it('không có tên -> chào "bạn"', () => {
    expect(renderChat(presentationInput({}, { name: null })).startsWith('Chào bạn 👋')).toBe(true);
    expect(renderChat(presentationInput({}, { name: '   ' })).startsWith('Chào bạn 👋')).toBe(true);
  });

  it('mọi ngân sách đều OK -> một dòng xác nhận', () => {
    const ctx = presentationInput().insight.report;
    const ok = ctx.budgets.map((b) => ({ ...b, spent: 100_000, percentUsed: 5, status: 'OK' as const }));
    const text = renderChat(presentationInput({ budgets: ok }));
    expect(text).toContain('• ✅ Tất cả ngân sách đều trong hạn mức');
    expect(text).not.toContain('🔴 Ăn uống');
  });

  it('không có thu trong tháng -> chỉ ghi số đã chi', () => {
    const base = presentationInput().insight.report.summary;
    const text = renderChat(presentationInput({ summary: { ...base, totalIncome: 0, net: -base.totalExpense } }));
    expect(text).toContain('• Đã chi 4.300.000đ\n');
  });

  it('tháng trống: không có khối số liệu', () => {
    const base = presentationInput().insight.report.summary;
    const text = renderChat(
      presentationInput({
        budgets: [],
        summary: { ...base, totalIncome: 0, totalExpense: 0, net: 0, expenseByCategory: {}, transactionCount: 0 },
      }),
    );
    expect(text).toContain('ℹ️ Chưa có giao dịch nào trong tháng 11/2026 để phân tích.');
    expect(text).not.toContain('• ');
  });

  it('cắt tin nhắn quá dài', () => {
    const text = renderChat(presentationInput({}, { insight: { headline: 'x'.repeat(2000) } }));
    expect(text).toHaveLength(CHAT_MAX_LENGTH);
    expect(text.endsWith('…')).toBe(true);
  });
});
