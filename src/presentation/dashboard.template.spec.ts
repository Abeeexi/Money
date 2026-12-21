import { renderDashboard } from './dashboard.template';
import { presentationInput } from './test-fixtures';

describe('renderDashboard', () => {
  const types = (persona: 'STUDENT' | 'OFFICE_WORKER' | 'SAVER') =>
    renderDashboard(presentationInput({ persona })).map((c) => c.type);

  it('thứ tự thẻ theo persona', () => {
    expect(types('STUDENT')).toEqual(['headline', 'budgets', 'breakdown', 'summary', 'saving_goal', 'recommendations']);
    expect(types('OFFICE_WORKER')).toEqual(['summary', 'headline', 'budgets', 'breakdown', 'saving_goal', 'recommendations']);
    expect(types('SAVER')).toEqual(['saving_goal', 'summary', 'budgets', 'breakdown', 'headline', 'recommendations']);
  });

  const cards = renderDashboard(presentationInput());
  const card = <T extends string>(type: T) => cards.find((c) => c.type === type) as Extract<(typeof cards)[number], { type: T }>;

  it('thẻ headline: mức độ danger khi vượt ngân sách', () => {
    expect(card('headline')).toMatchObject({
      tone: 'danger',
      text: 'Cần chú ý: bạn đã vượt ngân sách ăn uống trong tháng 11/2026.',
    });
  });

  it('thẻ tổng quan', () => {
    expect(card('summary')).toEqual({
      type: 'summary',
      title: 'Tổng quan tháng',
      income: { amount: 5_000_000, display: '5.000.000đ' },
      expense: { amount: 4_300_000, display: '4.300.000đ' },
      saved: { amount: 0, display: '0đ' },
      net: { amount: 700_000, display: '700.000đ' },
      spentPercentOfIncome: 86,
    });
  });

  it('thẻ ngân sách: thanh tiến độ chặn ở 100, màu theo trạng thái', () => {
    expect(card('budgets').items).toEqual([
      {
        category: 'FOOD', label: 'Ăn uống',
        spent: { amount: 2_100_000, display: '2.100.000đ' },
        limit: { amount: 2_000_000, display: '2.000.000đ' },
        remaining: { amount: -100_000, display: '-100.000đ' },
        percentUsed: 105, progress: 100, status: 'EXCEEDED', tone: 'danger',
      },
      {
        category: 'TRANSPORT', label: 'Đi lại',
        spent: { amount: 850_000, display: '850.000đ' },
        limit: { amount: 1_000_000, display: '1.000.000đ' },
        remaining: { amount: 150_000, display: '150.000đ' },
        percentUsed: 85, progress: 85, status: 'WARNING', tone: 'warning',
      },
    ]);
  });

  it('thẻ "tiền đi đâu": sắp xếp giảm dần, có % tổng chi', () => {
    expect(card('breakdown').items.map((i) => [i.label, i.amount.display, i.percent])).toEqual([
      ['Ăn uống', '2.100.000đ', 48],
      ['Nhà ở', '1.200.000đ', 27],
      ['Đi lại', '850.000đ', 19],
      ['Chưa phân loại', '150.000đ', 3],
    ]);
  });

  it('thẻ mục tiêu tiết kiệm', () => {
    expect(card('saving_goal')).toEqual({
      type: 'saving_goal',
      title: 'Mục tiêu tiết kiệm',
      target: { amount: 1_000_000, display: '1.000.000đ' },
      saved: { amount: 700_000, display: '700.000đ' },
      percent: 70,
      progress: 70,
      achieved: false,
      estimated: true,
      tone: 'warning',
    });
  });

  it('thẻ mục tiêu tiết kiệm: có ghi khoản để dành thì tính theo các khoản đó, không ước tính nữa', () => {
    const base = presentationInput().insight.report.summary;
    const withSaving = renderDashboard(
      presentationInput({ summary: { ...base, totalSaved: 1_200_000, net: base.net - 1_200_000 } }),
    ).find((c) => c.type === 'saving_goal');
    expect(withSaving).toMatchObject({
      saved: { amount: 1_200_000 },
      percent: 120,
      progress: 100,
      achieved: true,
      estimated: false,
    });
  });

  it('không có thẻ mục tiêu khi chưa đặt mục tiêu', () => {
    expect(renderDashboard(presentationInput({ monthlySavingGoal: null })).map((c) => c.type)).not.toContain('saving_goal');
  });

  it('đạt mục tiêu tiết kiệm -> achieved, tone ok, progress chặn 100', () => {
    const base = presentationInput().insight.report.summary;
    const c = renderDashboard(presentationInput({ summary: { ...base, totalExpense: 2_000_000 } })).find(
      (x) => x.type === 'saving_goal',
    );
    expect(c).toMatchObject({ saved: { amount: 3_000_000 }, percent: 300, progress: 100, achieved: true, tone: 'ok' });
  });

  it('chưa đặt ngân sách / mục tiêu -> bỏ các thẻ đó', () => {
    const t = renderDashboard(presentationInput({ budgets: [], monthlySavingGoal: null })).map((c) => c.type);
    expect(t).toEqual(['headline', 'breakdown', 'summary', 'recommendations']);
  });

  it('không biết thu nhập -> spentPercentOfIncome null; thẻ tiết kiệm vẫn hiện 0đ để người dùng ghi khoản để dành', () => {
    const base = presentationInput().insight.report.summary;
    const out = renderDashboard(presentationInput({ monthlyIncome: null, summary: { ...base, totalIncome: 0 } }));
    expect(out.find((c) => c.type === 'summary')).toMatchObject({ spentPercentOfIncome: null });
    expect(out.find((c) => c.type === 'saving_goal')).toMatchObject({
      saved: { amount: 0 },
      achieved: false,
      estimated: false,
    });
  });

  it('tháng trống: tone neutral, không có thẻ "tiền đi đâu"', () => {
    const base = presentationInput().insight.report.summary;
    const out = renderDashboard(
      presentationInput({
        budgets: [],
        monthlySavingGoal: null,
        summary: { ...base, totalIncome: 0, totalExpense: 0, net: 0, expenseByCategory: {}, transactionCount: 0 },
      }),
    );
    expect(out.map((c) => c.type)).toEqual(['headline', 'summary', 'recommendations']);
    expect(out[0]).toMatchObject({ tone: 'neutral' });
  });
});
