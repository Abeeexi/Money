import { Logger } from '@nestjs/common';
import { MonthlyReportService } from '../logic/monthly-report.service';
import { entry } from '../logic/test-helpers';
import { UserService } from '../logic/user.service';
import { InMemoryBudgetStore, InMemoryTransactionStore, InMemoryUserStore } from '../testing/in-memory.stores';
import { createAiProvider } from './ai.module';
import { AiProvider } from './ai.provider';
import { AiPrompt, ClassificationItem } from './ai.types';
import { AiOptions, AiService } from './ai.service';
import { MockAiProvider } from './mock.provider';
import { PERSONA_TIPS } from './persona-tips';

/** Provider giả có thể lập trình: trả lời theo hàm truyền vào và ghi lại các prompt đã nhận. */
class ScriptedProvider extends AiProvider {
  readonly name = 'scripted';
  prompts: AiPrompt[] = [];
  constructor(private readonly reply: (p: AiPrompt) => Promise<string>) {
    super();
  }
  complete(p: AiPrompt): Promise<string> {
    this.prompts.push(p);
    return this.reply(p);
  }
}

/** Trả lời phân loại bằng bảng description -> category; insight trả JSON hợp lệ. */
const classifyBy = (table: Record<string, string>) => async (p: AiPrompt) =>
  p.task === 'classify'
    ? JSON.stringify({
        results: (p.input as ClassificationItem[]).map((i) => ({ ref: i.ref, category: table[i.description] ?? null })),
      })
    : JSON.stringify({ headline: 'AI thật', insights: ['i'], recommendations: ['r'] });

const USER_ID = '11111111-1111-4111-8111-111111111111';

async function setup(provider: AiProvider, options: Partial<AiOptions> = {}) {
  const users = new InMemoryUserStore();
  const txs = new InMemoryTransactionStore();
  const budgets = new InMemoryBudgetStore();
  users.users.set(USER_ID, {
    id: USER_ID,
    email: 'an@example.com',
    name: 'An',
    profile: { persona: 'STUDENT', monthlyIncome: 5_000_000, monthlySavingGoal: null },
  });
  const add = (amount: number, category: 'UNCATEGORIZED' | 'FOOD' | 'SALARY', description: string, day: number, direction: 'EXPENSE' | 'INCOME' = 'EXPENSE') =>
    txs.rows.push({
      userId: USER_ID, externalId: null, amount, direction, category, rawCategory: null, description,
      occurredAt: new Date(`2026-11-${String(day).padStart(2, '0')}T12:00:00+07:00`), source: 'MANUAL',
    });
  add(5_000_000, 'SALARY', 'Lương', 1, 'INCOME');
  add(1_500_000, 'FOOD', 'Đi chợ', 2);
  add(400_000, 'UNCATEGORIZED', 'Cơm tấm', 3); // rule từ khóa bắt được ("com")
  add(600_000, 'UNCATEGORIZED', 'Bún đậu mắm tôm Hàng Khay', 4); // rule bắt được ("bun")
  add(300_000, 'UNCATEGORIZED', 'Mì cay 7 cấp độ', 5); // chỉ AI đoán được
  add(250_000, 'UNCATEGORIZED', 'Quà sinh nhật bạn', 6); // AI cũng không chắc
  await budgets.upsert(USER_ID, { category: 'FOOD', monthlyLimit: 2_500_000 });

  const opts = Object.assign(new AiOptions(), options);
  const service = new AiService(provider, new UserService(users), new MonthlyReportService(txs, budgets), opts);
  return { service };
}

beforeAll(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined));
afterAll(() => jest.restoreAllMocks());

describe('AiService.generateMonthlyInsights', () => {
  it('AI phân loại phần rule bỏ sót, rồi sinh nhận xét từ model', async () => {
    const provider = new ScriptedProvider(classifyBy({ 'Mì cay 7 cấp độ': 'FOOD' }));
    const { service } = await setup(provider);

    const r = await service.generateMonthlyInsights(USER_ID, '2026-11');

    // Chỉ 2 giao dịch rule không bắt được mới được gửi cho AI
    const classifyPrompt = provider.prompts.find((p) => p.task === 'classify');
    expect((classifyPrompt?.input as ClassificationItem[]).map((i) => i.description)).toEqual([
      'Mì cay 7 cấp độ',
      'Quà sinh nhật bạn',
    ]);
    expect(r.report.summary.expenseByCategory).toEqual({ FOOD: 2_800_000, UNCATEGORIZED: 250_000 });
    expect(r.report.uncategorizedCount).toBe(1);
    expect(r.report.budgets[0]).toMatchObject({ category: 'FOOD', status: 'EXCEEDED', percentUsed: 112 });

    expect(r).toMatchObject({
      month: '2026-11',
      persona: 'STUDENT',
      generatedBy: 'scripted',
      headline: 'AI thật',
    });
  });

  it('prompt nhận xét chứa profile nhưng KHÔNG chứa email hay tên', async () => {
    const provider = new ScriptedProvider(classifyBy({}));
    const { service } = await setup(provider);
    await service.generateMonthlyInsights(USER_ID, '2026-11');

    const insight = provider.prompts.find((p) => p.task === 'insight') as AiPrompt;
    expect(insight.user).toContain('"persona": "STUDENT"');
    const sent = provider.prompts.map((p) => p.system + p.user).join('\n');
    expect(sent).not.toContain('an@example.com');
    expect(sent).not.toContain(USER_ID);
  });

  it.each([
    ['AI trả rác', async () => 'xin lỗi, tôi không hiểu'],
    ['AI trả JSON sai kiểu', async () => JSON.stringify({ headline: 1 })],
    ['AI lỗi mạng', async () => Promise.reject(new Error('ECONNRESET'))],
  ])('%s -> dùng rule theo persona (fallback), không lỗi', async (_name, reply) => {
    const { service } = await setup(new ScriptedProvider(reply));
    const r = await service.generateMonthlyInsights(USER_ID, '2026-11');

    expect(r.generatedBy).toBe('fallback');
    // Không có AI phân loại: ăn uống = 2.500.000đ = đúng hạn mức -> "sắp chạm", chưa vượt
    expect(r.headline).toBe('Sắp chạm hạn mức: ăn uống đã dùng 100% ngân sách tháng 11/2026.');
    expect(r.recommendations[0]).toBe(PERSONA_TIPS.STUDENT.FOOD);
    // Phân loại AI thất bại -> giữ UNCATEGORIZED, số liệu vẫn đúng
    expect(r.report.summary.expenseByCategory).toEqual({ FOOD: 2_500_000, UNCATEGORIZED: 550_000 });
  });

  it('AI treo quá thời gian chờ -> fallback', async () => {
    const hang = () => new Promise<string>(() => undefined);
    const { service } = await setup(new ScriptedProvider(hang), { timeoutMs: 30 });
    const r = await service.generateMonthlyInsights(USER_ID, '2026-11');
    expect(r.generatedBy).toBe('fallback');
  });

  it('dùng MockAiProvider: nội dung theo persona, generatedBy = "mock"', async () => {
    const { service } = await setup(new MockAiProvider());
    const r = await service.generateMonthlyInsights(USER_ID, '2026-11');
    expect(r.generatedBy).toBe('mock');
    expect(r.recommendations[0]).toBe(PERSONA_TIPS.STUDENT.FOOD);
  });
});

describe('AiService.classifyUncategorized', () => {
  it('chia lô theo classifyBatchSize và dừng ở classifyMaxItems', async () => {
    const provider = new ScriptedProvider(classifyBy({}));
    const { service } = await setup(provider, { classifyBatchSize: 2, classifyMaxItems: 5 });
    const rows = Array.from({ length: 7 }, (_, i) =>
      entry(10_000, 'UNCATEGORIZED', '2026-11-01T10:00:00+07:00', 'EXPENSE', `khoản ${i}`),
    );
    await service.classifyUncategorized(rows);
    expect(provider.prompts.map((p) => (p.input as ClassificationItem[]).length)).toEqual([2, 2, 1]);
  });

  it('bỏ qua giao dịch không có mô tả hoặc đã có category, không sửa mảng gốc', async () => {
    const provider = new ScriptedProvider(classifyBy({ 'x': 'SHOPPING' }));
    const { service } = await setup(provider);
    const rows = [
      entry(1, 'UNCATEGORIZED', '2026-11-01T10:00:00+07:00', 'EXPENSE', null),
      entry(1, 'FOOD', '2026-11-01T10:00:00+07:00', 'EXPENSE', 'x'),
      entry(1, 'UNCATEGORIZED', '2026-11-01T10:00:00+07:00', 'EXPENSE', 'x'),
    ];
    const out = await service.classifyUncategorized(rows);
    expect(out.map((e) => e.category)).toEqual(['UNCATEGORIZED', 'FOOD', 'SHOPPING']);
    expect(rows[2].category).toBe('UNCATEGORIZED');
    expect((provider.prompts[0].input as ClassificationItem[]).map((i) => i.ref)).toEqual([2]);
  });

  it('không có gì cần phân loại -> không gọi AI', async () => {
    const provider = new ScriptedProvider(classifyBy({}));
    const { service } = await setup(provider);
    await service.classifyUncategorized([entry(1, 'FOOD', '2026-11-01T10:00:00+07:00')]);
    expect(provider.prompts).toHaveLength(0);
  });
});

describe('createAiProvider', () => {
  it.each([[undefined], [''], ['mock'], [' MOCK ']])('%p -> mock', (name) => {
    expect(createAiProvider(name).name).toBe('mock');
  });

  it('provider chưa hỗ trợ -> báo lỗi rõ ràng khi khởi động', () => {
    expect(() => createAiProvider('openai')).toThrow('AI_PROVIDER="openai" chưa được hỗ trợ');
  });
});
