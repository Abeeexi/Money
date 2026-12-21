import { PERSONA_TIPS } from './persona-tips';
import { generateRuleInsights } from './rule-insights';
import { studentContext } from './test-fixtures';

describe('generateRuleInsights', () => {
  it('sinh viên vượt ngân sách ăn uống: headline, số liệu và lời khuyên cụ thể', () => {
    const r = generateRuleInsights(studentContext());

    expect(r.headline).toBe('Cần chú ý: bạn đã vượt ngân sách ăn uống trong tháng 11/2026.');
    expect(r.insights).toEqual([
      'Tổng chi 4.300.000đ, nhiều nhất là ăn uống 2.100.000đ (48% tổng chi).',
      'Bạn đã chi 86% thu nhập 5.000.000đ.',
      'Còn thiếu 300.000đ để đạt mục tiêu tiết kiệm 1.000.000đ.',
      'Ăn uống: đã chi 2.100.000đ trên hạn mức 2.000.000đ, vượt 100.000đ.',
      'Có 150.000đ chi tiêu chưa phân loại được.',
    ]);
    // Vượt (FOOD) trước, rồi sắp chạm (TRANSPORT), cuối cùng là mẹo tiết kiệm
    expect(r.recommendations).toEqual([
      PERSONA_TIPS.STUDENT.FOOD,
      PERSONA_TIPS.STUDENT.TRANSPORT,
      PERSONA_TIPS.STUDENT.SAVING,
    ]);
  });

  it('cùng số liệu nhưng persona khác -> lời khuyên khác', () => {
    const student = generateRuleInsights(studentContext());
    const office = generateRuleInsights(studentContext({ persona: 'OFFICE_WORKER' }));
    const saver = generateRuleInsights(studentContext({ persona: 'SAVER' }));
    expect(office.recommendations[0]).toBe(PERSONA_TIPS.OFFICE_WORKER.FOOD);
    expect(new Set([student.recommendations[0], office.recommendations[0], saver.recommendations[0]]).size).toBe(3);
  });

  it('chi vượt thu nhập -> headline "Đáng lo" được ưu tiên', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({ ...ctx, summary: { ...ctx.summary, totalExpense: 5_600_000, net: -600_000 } });
    expect(r.headline).toBe('Đáng lo: tháng 11/2026 bạn đã chi 5.600.000đ, nhiều hơn thu nhập 600.000đ.');
  });

  it('không có thu trong tháng -> dùng thu nhập khai trong profile', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({ ...ctx, summary: { ...ctx.summary, totalIncome: 0, net: -4_300_000 } });
    expect(r.insights[1]).toBe('Bạn đã chi 86% thu nhập 5.000.000đ.');
  });

  it('không biết thu nhập -> không nói về % thu nhập hay mục tiêu tiết kiệm', () => {
    const ctx = studentContext({ monthlyIncome: null });
    const r = generateRuleInsights({ ...ctx, summary: { ...ctx.summary, totalIncome: 0 } });
    expect(r.insights.join(' ')).not.toContain('thu nhập');
    expect(r.insights.join(' ')).not.toContain('mục tiêu');
  });

  it('đạt mục tiêu tiết kiệm', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({ ...ctx, summary: { ...ctx.summary, totalExpense: 3_500_000 } });
    expect(r.insights).toContain('Bạn để dành được 1.500.000đ, đạt mục tiêu tiết kiệm 1.000.000đ.');
  });

  it('chỉ có cảnh báo (chưa vượt)', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({ ...ctx, budgets: [ctx.budgets[1]] });
    expect(r.headline).toBe('Sắp chạm hạn mức: đi lại đã dùng 85% ngân sách tháng 11/2026.');
  });

  it('mọi thứ ổn, chưa đặt ngân sách -> gợi ý đặt ngân sách cho nhóm chi lớn nhất', () => {
    const ctx = studentContext({ budgets: [] });
    const r = generateRuleInsights(ctx);
    expect(r.headline).toBe('Ổn: chi tiêu tháng 11/2026 đang trong tầm kiểm soát, tổng chi 4.300.000đ.');
    expect(r.recommendations).toContain('Đặt ngân sách cho nhóm ăn uống để được cảnh báo khi chi gần chạm hạn mức.');
  });

  it('không khuyên cắt giảm chi cho sức khỏe', () => {
    const ctx = studentContext({
      budgets: [{ category: 'HEALTH', spent: 900_000, limit: 500_000, remaining: -400_000, percentUsed: 180, status: 'EXCEEDED' }],
    });
    const r = generateRuleInsights(ctx);
    expect(r.recommendations).toEqual([PERSONA_TIPS.STUDENT.SAVING]);
  });

  it('tháng không có giao dịch', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({
      ...ctx,
      budgets: [],
      summary: { ...ctx.summary, totalIncome: 0, totalExpense: 0, net: 0, expenseByCategory: {}, transactionCount: 0 },
    });
    expect(r.headline).toBe('Chưa có giao dịch nào trong tháng 11/2026 để phân tích.');
    expect(r.insights).toEqual(['Thêm giao dịch để nhận phân tích chi tiêu.']);
    expect(r.recommendations).toEqual([PERSONA_TIPS.STUDENT.SAVING]);
  });

  it('có ghi khoản để dành: nhận xét theo số đã để dành thật, không ước tính', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({ ...ctx, summary: { ...ctx.summary, totalSaved: 400_000, net: ctx.summary.net - 400_000 } });
    expect(r.insights).toContain('Bạn đã để dành 400.000đ, còn thiếu 600.000đ để đạt mục tiêu 1.000.000đ.');
  });

  it('đầu tháng chỉ có thu nhập khai trong hồ sơ, chưa ghi gì: không báo nhầm "đã đạt mục tiêu"', () => {
    const ctx = studentContext();
    const r = generateRuleInsights({
      ...ctx,
      summary: { ...ctx.summary, totalIncome: 0, totalExpense: 45_000, net: -45_000, expenseByCategory: { FOOD: 45_000 }, transactionCount: 1 },
    });
    expect(r.insights.join(' ')).not.toContain('mục tiêu');
  });

  it('chưa biết thu nhập nhưng có ghi khoản để dành vẫn nhận xét được mục tiêu', () => {
    const ctx = studentContext({ monthlyIncome: null });
    const r = generateRuleInsights({
      ...ctx,
      summary: { ...ctx.summary, totalIncome: 0, totalSaved: 1_000_000 },
    });
    expect(r.insights).toContain('Bạn đã để dành 1.000.000đ, đạt mục tiêu tiết kiệm 1.000.000đ.');
  });
});
