import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AddressInfo } from 'node:net';
import { AiProvider } from '../ai/ai.provider';
import { AiOptions, AiService } from '../ai/ai.service';
import { MockAiProvider } from '../ai/mock.provider';
import { BudgetStore } from '../data/budget.store';
import { TransactionIngestService } from '../data/transaction-ingest.service';
import { TransactionStore } from '../data/transaction.store';
import { UserStore } from '../data/user.store';
import { BudgetService } from '../logic/budget.service';
import { monthKeyOf } from '../logic/month.util';
import { signToken } from '../logic/auth-token';
import { AuthOptions, AuthService } from '../logic/auth.service';
import { MonthlyReportService } from '../logic/monthly-report.service';
import { TransactionService } from '../logic/transaction.service';
import { UserService } from '../logic/user.service';
import { InMemoryBudgetStore, InMemoryTransactionStore, InMemoryUserStore } from '../testing/in-memory.stores';
import { API_CONTROLLERS } from './api.module';
import { AuthGuard } from './auth.guard';
import { configureApp } from './configure-app';

// Integration test: chạy server Nest thật (HTTP thật, routing, filter, body parser),
// chỉ thay Postgres bằng store trong bộ nhớ.

let app: NestExpressApplication;
let baseUrl: string;

async function startApp(): Promise<void> {
  @Module({
    controllers: API_CONTROLLERS,
    providers: [
      UserService,
      BudgetService,
      MonthlyReportService,
      TransactionIngestService,
      TransactionService,
      { provide: UserStore, useValue: new InMemoryUserStore() },
      { provide: TransactionStore, useValue: new InMemoryTransactionStore() },
      { provide: BudgetStore, useValue: new InMemoryBudgetStore() },
      { provide: AiProvider, useValue: new MockAiProvider() },
      AiOptions,
      AiService,
      AuthService,
      AuthGuard,
      { provide: AuthOptions, useValue: new AuthOptions(TEST_SECRET) },
    ],
  })
  class TestModule {}

  app = configureApp(await NestFactory.create<NestExpressApplication>(TestModule, { logger: false }));
  await app.listen(0, '127.0.0.1');
  baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api`;
}

/** Token của từng user tạo trong test; `call` tự gắn theo userId trên đường dẫn. */
const tokens = new Map<string, string>();
const PASSWORD = 'mat-khau-123';
const TEST_SECRET = 'khoa-bi-mat-chi-dung-cho-test-0123456789';

// Token hợp lệ của một user không còn trong DB (vd đã bị xóa) -> các route trả 404.
const GHOST = '00000000-0000-0000-0000-000000000000';
tokens.set(GHOST, signToken({ sub: GHOST, exp: 4_102_444_800 }, TEST_SECRET));

/** `token`: bỏ trống = tự chọn theo đường dẫn, null = không gửi token. */
async function call(method: string, path: string, body?: unknown, token?: string | null) {
  const owner = /^\/users\/([^/?]+)/.exec(path)?.[1];
  const auth = token === undefined ? (owner ? tokens.get(owner) : undefined) : (token ?? undefined);
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (auth) headers.authorization = `Bearer ${auth}`;
  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function createUser(email = 'an@example.com', persona = 'sinh viên') {
  const res = await call('POST', '/auth/register', {
    email, password: PASSWORD, name: 'An', persona, monthlyIncome: 5_000_000,
  });
  expect(res.status).toBe(201);
  tokens.set(res.body.user.id, res.body.token);
  return res.body.user.id as string;
}

beforeEach(startApp);
afterEach(() => app.close());

describe('GET /api/health', () => {
  it('200', async () => {
    expect(await call('GET', '/health')).toEqual({ status: 200, body: { status: 'ok' } });
  });
});

describe('/api/users', () => {
  it('tạo user, chuẩn hóa email và persona tiếng Việt', async () => {
    const res = await call('POST', '/auth/register', {
      password: PASSWORD,
      email: '  An@Example.COM ',
      name: ' Nguyễn An ',
      persona: 'Sinh viên',
      monthlyIncome: 4_000_000,
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: 'an@example.com',
      name: 'Nguyễn An',
      profile: { persona: 'STUDENT', monthlyIncome: 4_000_000, monthlySavingGoal: null },
    });

    const got = await call('GET', `/users/${res.body.user.id}`, undefined, res.body.token);
    expect(got).toEqual({ status: 200, body: res.body.user });
    expect(JSON.stringify(got.body)).not.toContain('password');
  });

  it('400 và liệt kê đủ các lỗi', async () => {
    const res = await call('POST', '/auth/register', { email: 'sai', password: PASSWORD, persona: 'phi hành gia', monthlyIncome: -1 });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('email không hợp lệ');
    expect(res.body.message).toContain('persona phải là một trong');
    expect(res.body.message).toContain('monthlyIncome');
  });

  it('400 khi body không phải object', async () => {
    expect((await call('POST', '/auth/register', [1, 2])).status).toBe(400);
  });

  it('409 khi email trùng', async () => {
    await createUser('an@example.com');
    const res = await call('POST', '/auth/register', { email: 'AN@example.com', password: PASSWORD, persona: 'SAVER' });
    expect(res.status).toBe(409);
  });

  it.each([['00000000-0000-0000-0000-000000000000'], ['khong-phai-uuid']])('403 khi xem id %s không phải của mình', async (id) => {
    const me = await createUser();
    expect((await call('GET', `/users/${id}`, undefined, tokens.get(me))).status).toBe(403);
  });
});

describe('PATCH /api/users/:id/profile', () => {
  it('đặt mục tiêu để dành sau khi đăng ký, sửa từng trường, gửi null để xóa', async () => {
    const id = await createUser();
    let res = await call('PATCH', `/users/${id}/profile`, { monthlySavingGoal: 2_000_000 });
    expect(res.status).toBe(200);
    expect(res.body.profile).toEqual({ persona: 'STUDENT', monthlyIncome: 5_000_000, monthlySavingGoal: 2_000_000 });

    res = await call('PATCH', `/users/${id}/profile`, { name: ' Bình ', persona: 'tiết kiệm', monthlyIncome: null });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Bình');
    expect(res.body.profile).toEqual({ persona: 'SAVER', monthlyIncome: null, monthlySavingGoal: 2_000_000 });
    expect((await call('GET', `/users/${id}`)).body.profile.monthlySavingGoal).toBe(2_000_000);
  });

  it('400 khi dữ liệu sai hoặc không có gì để sửa', async () => {
    const id = await createUser();
    const bad = await call('PATCH', `/users/${id}/profile`, { monthlySavingGoal: -1, persona: 'phi hành gia' });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toContain('monthlySavingGoal');
    expect(bad.body.message).toContain('persona');
    expect((await call('PATCH', `/users/${id}/profile`, {})).status).toBe(400);
  });

  it('403 khi sửa hồ sơ người khác, 401 khi chưa đăng nhập', async () => {
    const a = await createUser('a@example.com');
    const b = await createUser('b@example.com');
    expect((await call('PATCH', `/users/${b}/profile`, { monthlySavingGoal: 1 }, tokens.get(a))).status).toBe(403);
    expect((await call('PATCH', `/users/${b}/profile`, { monthlySavingGoal: 1 }, null)).status).toBe(401);
  });

  it('ghi "bỏ heo 2tr" -> khoản để dành, không vào chi tiêu, mục tiêu tính theo khoản này', async () => {
    const id = await createUser();
    await call('PATCH', `/users/${id}/profile`, { monthlySavingGoal: 3_000_000 });
    const quick = await call('POST', `/users/${id}/transactions/quick`, { text: 'bỏ heo 2tr' });
    expect(quick.status).toBe(201);
    expect(quick.body.transaction).toMatchObject({ amount: 2_000_000, direction: 'EXPENSE', category: 'SAVING' });
    expect(quick.body.budget).toBeNull();

    const month = quick.body.month;
    const report = await call('GET', `/users/${id}/reports/monthly?month=${month}`);
    expect(report.body.summary).toMatchObject({ totalExpense: 0, totalSaved: 2_000_000, net: -2_000_000 });

    const dash = await call('GET', `/users/${id}/insights/monthly/dashboard?month=${month}`);
    const goal = dash.body.cards.find((c: { type: string }) => c.type === 'saving_goal');
    expect(goal).toMatchObject({ saved: { amount: 2_000_000 }, target: { amount: 3_000_000 }, estimated: false, achieved: false });
    expect(dash.body.cards.find((c: { type: string }) => c.type === 'breakdown')?.items ?? []).toEqual([]);
  });

  it('không đặt được ngân sách cho nhóm để dành', async () => {
    const id = await createUser();
    expect((await call('PUT', `/users/${id}/budgets/SAVING`, { monthlyLimit: 1_000_000 })).status).toBe(400);
  });
});

describe('/api/auth', () => {
  it('đăng nhập đúng -> token dùng được; email không phân biệt hoa thường', async () => {
    const id = await createUser('login@example.com');
    const res = await call('POST', '/auth/login', { email: ' LOGIN@example.com ', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(id);
    const me = await call('GET', '/auth/me', undefined, res.body.token);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe('login@example.com');
  });

  it.each([
    ['sai mật khẩu', { email: 'login@example.com', password: 'sai-mat-khau' }],
    ['email chưa đăng ký', { email: 'khong-co@example.com', password: PASSWORD }],
    ['thiếu mật khẩu', { email: 'login@example.com' }],
  ])('401 khi %s, cùng một thông báo', async (_, body) => {
    await createUser('login@example.com');
    const res = await call('POST', '/auth/login', body);
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Email hoặc mật khẩu không đúng');
  });

  it('400 khi mật khẩu quá ngắn', async () => {
    const res = await call('POST', '/auth/register', { email: 'x@example.com', password: '123', persona: 'SAVER' });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('ít nhất 8 ký tự');
  });

  it.each([
    ['không có token', null],
    ['token giả', 'abc.def'],
  ])('401 khi %s', async (_, token) => {
    const id = await createUser();
    for (const path of [`/users/${id}`, `/users/${id}/transactions`, `/users/${id}/budgets`, `/users/${id}/reports/monthly`,
      `/users/${id}/insights/monthly/dashboard`, '/auth/me']) {
      expect((await call('GET', path, undefined, token)).status).toBe(401);
    }
  });

  it('403 khi dùng token của user A để đọc / ghi dữ liệu user B', async () => {
    const a = await createUser('a@example.com');
    const b = await createUser('b@example.com');
    const tokenA = tokens.get(a);
    expect((await call('GET', `/users/${b}/transactions`, undefined, tokenA)).status).toBe(403);
    expect((await call('POST', `/users/${b}/transactions/quick`, { text: '45k cơm' }, tokenA)).status).toBe(403);
    expect((await call('PUT', `/users/${b}/budgets/FOOD`, { monthlyLimit: 1 }, tokenA)).status).toBe(403);
  });

  it('health không cần đăng nhập', async () => {
    expect((await call('GET', '/health', undefined, null)).status).toBe(200);
  });
});

describe('POST /api/users/:id/transactions', () => {
  it('lưu bản hợp lệ, trả lý do cho bản lỗi, không lưu trùng khi gửi lại', async () => {
    const userId = await createUser();
    const payload = {
      transactions: [
        { id: 'm1', amount: '-45.000đ', category: 'Ăn uống', timestamp: '01/11/2026 12:30', source: 'MoMo' },
        { id: 'm2', amount: 'abc', timestamp: '01/11/2026', source: 'MoMo' },
        { id: 'b1', amount: '15tr', category: 'Lương', timestamp: '2026-11-05', source: 'bank' },
      ],
    };

    const first = await call('POST', `/users/${userId}/transactions`, payload);
    expect(first.status).toBe(201);
    expect(first.body).toEqual({
      received: 3,
      saved: 2,
      skippedDuplicates: 0,
      rejected: [{ index: 1, errors: [expect.stringContaining('Không đọc được số tiền')] }],
    });

    const again = await call('POST', `/users/${userId}/transactions`, payload);
    expect(again.body.saved).toBe(0);
    expect(again.body.skippedDuplicates).toBe(2);
  });

  it.each([
    [{}, 'transactions phải là mảng'],
    [{ transactions: [] }, 'transactions phải là mảng'],
    [{ transactions: [{ amount: 1 }, 'x'] }, 'transactions[1]'],
    [{ transactions: Array(1001).fill({}) }, 'Tối đa 1000'],
  ])('400 với body %#', async (body, message) => {
    const userId = await createUser();
    const res = await call('POST', `/users/${userId}/transactions`, body);
    expect(res.status).toBe(400);
    expect(res.body.message).toContain(message);
  });

  it('404 khi user không tồn tại', async () => {
    const res = await call('POST', '/users/00000000-0000-0000-0000-000000000000/transactions', {
      transactions: [{ amount: 1000, timestamp: '2026-11-01', source: 'MANUAL' }],
    });
    expect(res.status).toBe(404);
  });
});

describe('/api/users/:id/budgets', () => {
  it('đặt, cập nhật, liệt kê và xóa ngân sách', async () => {
    const userId = await createUser();
    const base = `/users/${userId}/budgets`;

    expect(await call('PUT', `${base}/FOOD`, { monthlyLimit: 3_000_000 })).toEqual({
      status: 200,
      body: { category: 'FOOD', monthlyLimit: 3_000_000 },
    });
    await call('PUT', `${base}/${encodeURIComponent('Ăn uống')}`, { monthlyLimit: 2_500_000 });
    await call('PUT', `${base}/transport`, { monthlyLimit: 1_000_000 });

    expect((await call('GET', base)).body).toEqual({
      budgets: [
        { category: 'FOOD', monthlyLimit: 2_500_000 },
        { category: 'TRANSPORT', monthlyLimit: 1_000_000 },
      ],
    });

    expect((await call('DELETE', `${base}/FOOD`)).status).toBe(204);
    expect((await call('DELETE', `${base}/FOOD`)).status).toBe(404);
  });

  it.each([
    ['FOOD', { monthlyLimit: 0 }],
    ['FOOD', { monthlyLimit: '3000000' }],
    ['FOOD', {}],
    [encodeURIComponent('Lương'), { monthlyLimit: 1_000_000 }],
    ['nhom-la', { monthlyLimit: 1_000_000 }],
  ])('400: PUT /%s %j', async (category, body) => {
    const userId = await createUser();
    expect((await call('PUT', `/users/${userId}/budgets/${category}`, body)).status).toBe(400);
  });
});

describe('GET /api/users/:id/reports/monthly', () => {
  it('báo cáo tháng đầy đủ: tổng hợp, phân loại từ khóa, cảnh báo ngân sách', async () => {
    const userId = await createUser();
    await call('POST', `/users/${userId}/transactions`, {
      transactions: [
        { amount: '12tr', category: 'Lương', timestamp: '2026-11-05', source: 'bank' },
        { amount: '-1.500.000', category: 'Ăn uống', timestamp: '03/11/2026', source: 'MoMo' },
        { amount: '-700k', description: 'GrabFood tối', timestamp: '10/11/2026', source: 'MoMo' },
        { amount: '-850k', description: 'Grab đi làm', timestamp: '12/11/2026', source: 'MoMo' },
        { amount: '-200k', description: 'linh tinh', timestamp: '15/11/2026', source: 'MANUAL' },
        { amount: '-9tr', category: 'Ăn uống', timestamp: '31/10/2026 23:30', source: 'MoMo' }, // tháng 10
      ],
    });
    await call('PUT', `/users/${userId}/budgets/FOOD`, { monthlyLimit: 2_000_000 });
    await call('PUT', `/users/${userId}/budgets/TRANSPORT`, { monthlyLimit: 1_000_000 });

    const res = await call('GET', `/users/${userId}/reports/monthly?month=2026-11`);
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({
      month: '2026-11',
      totalExpense: 3_250_000,
      totalIncome: 12_000_000,
      totalSaved: 0,
      net: 8_750_000,
      expenseByCategory: { FOOD: 2_200_000, TRANSPORT: 850_000, UNCATEGORIZED: 200_000 },
      transactionCount: 5,
    });
    expect(res.body.uncategorizedCount).toBe(1);
    expect(res.body.budgets).toEqual([
      { category: 'FOOD', spent: 2_200_000, limit: 2_000_000, remaining: -200_000, percentUsed: 110, status: 'EXCEEDED' },
      { category: 'TRANSPORT', spent: 850_000, limit: 1_000_000, remaining: 150_000, percentUsed: 85, status: 'WARNING' },
    ]);
  });

  it('bỏ trống month -> tháng hiện tại (giờ VN)', async () => {
    const userId = await createUser();
    const res = await call('GET', `/users/${userId}/reports/monthly`);
    expect(res.status).toBe(200);
    expect(res.body.summary.month).toBe(monthKeyOf(new Date()));
  });

  it('400 khi month sai định dạng', async () => {
    const userId = await createUser();
    const res = await call('GET', `/users/${userId}/reports/monthly?month=11-2026`);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('MonthKeyError');
  });

  it('404 khi user không tồn tại', async () => {
    expect((await call('GET', '/users/00000000-0000-0000-0000-000000000000/reports/monthly')).status).toBe(404);
  });
});

describe('GET /api/users/:id/insights/monthly', () => {
  it('trả nhận xét theo persona kèm số liệu báo cáo', async () => {
    const userId = await createUser('sv@example.com', 'sinh viên');
    await call('POST', `/users/${userId}/transactions`, {
      transactions: [
        { amount: '5tr', category: 'Lương', timestamp: '01/11/2026', source: 'bank' },
        { amount: '-1.800.000', category: 'Ăn uống', timestamp: '02/11/2026', source: 'MoMo' },
        { amount: '-300k', description: 'GrabFood tối', timestamp: '03/11/2026', source: 'MoMo' },
      ],
    });
    await call('PUT', `/users/${userId}/budgets/FOOD`, { monthlyLimit: 2_000_000 });

    const res = await call('GET', `/users/${userId}/insights/monthly?month=2026-11`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      month: '2026-11',
      persona: 'STUDENT',
      generatedBy: 'mock',
      headline: 'Cần chú ý: bạn đã vượt ngân sách ăn uống trong tháng 11/2026.',
    });
    expect(res.body.insights[0]).toBe('Tổng chi 2.100.000đ, nhiều nhất là ăn uống 2.100.000đ (100% tổng chi).');
    expect(res.body.recommendations[0]).toContain('căng tin trường'); // lời khuyên dành cho sinh viên
    expect(res.body.report.budgets[0]).toMatchObject({ category: 'FOOD', status: 'EXCEEDED' });
  });

  it('persona công sở nhận lời khuyên khác với cùng số liệu', async () => {
    const userId = await createUser('cs@example.com', 'công sở');
    await call('POST', `/users/${userId}/transactions`, {
      transactions: [{ amount: '-2.100.000', category: 'Ăn uống', timestamp: '02/11/2026', source: 'MoMo' }],
    });
    await call('PUT', `/users/${userId}/budgets/FOOD`, { monthlyLimit: 2_000_000 });
    const res = await call('GET', `/users/${userId}/insights/monthly?month=2026-11`);
    expect(res.body.persona).toBe('OFFICE_WORKER');
    expect(res.body.recommendations[0]).toContain('Mang cơm trưa đi làm');
  });

  it('404 user không tồn tại, 400 tháng sai', async () => {
    expect((await call('GET', '/users/00000000-0000-0000-0000-000000000000/insights/monthly')).status).toBe(404);
    const userId = await createUser();
    expect((await call('GET', `/users/${userId}/insights/monthly?month=2026-13`)).status).toBe(400);
  });
});

describe('GET /api/users/:id/insights/monthly/chat và /dashboard', () => {
  async function seed(persona: string, email: string) {
    const userId = await createUser(email, persona);
    await call('POST', `/users/${userId}/transactions`, {
      transactions: [
        { amount: '5tr', category: 'Lương', timestamp: '01/11/2026', source: 'bank' },
        { amount: '-1.800.000', category: 'Ăn uống', timestamp: '02/11/2026', source: 'MoMo' },
        { amount: '-300k', description: 'GrabFood tối', timestamp: '03/11/2026', source: 'MoMo' },
        { amount: '-850k', description: 'Grab đi học', timestamp: '04/11/2026', source: 'MoMo' },
      ],
    });
    await call('PUT', `/users/${userId}/budgets/FOOD`, { monthlyLimit: 2_000_000 });
    await call('PUT', `/users/${userId}/budgets/TRANSPORT`, { monthlyLimit: 1_000_000 });
    return userId;
  }

  it('chat: tin nhắn ngắn có tên, headline, ngân sách cần chú ý', async () => {
    const userId = await seed('sinh viên', 'chat@example.com');
    const res = await call('GET', `/users/${userId}/insights/monthly/chat?month=2026-11`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ month: '2026-11', persona: 'STUDENT', generatedBy: 'mock' });
    expect(res.body.text).toContain('Chào An 👋 Tổng kết tháng 11/2026 của bạn nè:');
    expect(res.body.text).toContain('• 🔴 Ăn uống: 2.100.000đ / 2.000.000đ (105%)');
    expect(res.body.text).toContain('• 🟡 Đi lại: 850.000đ / 1.000.000đ (85%)');
  });

  it('dashboard: thẻ theo thứ tự persona', async () => {
    const userId = await seed('tiết kiệm', 'dash@example.com');
    const res = await call('GET', `/users/${userId}/insights/monthly/dashboard?month=2026-11`);
    expect(res.status).toBe(200);
    expect(res.body.persona).toBe('SAVER');
    // User mẫu chưa đặt mục tiêu tiết kiệm -> không có thẻ saving_goal
    expect(res.body.cards.map((c: { type: string }) => c.type)).toEqual([
      'summary', 'budgets', 'breakdown', 'headline', 'recommendations',
    ]);
    expect(res.body.cards[1].items[0]).toMatchObject({ category: 'FOOD', progress: 100, tone: 'danger' });
  });

  it('404 với user không tồn tại', async () => {
    const id = '00000000-0000-0000-0000-000000000000';
    expect((await call('GET', `/users/${id}/insights/monthly/chat`)).status).toBe(404);
    expect((await call('GET', `/users/${id}/insights/monthly/dashboard`)).status).toBe(404);
  });
});

describe('Trang dashboard (file tĩnh)', () => {
  const root = () => baseUrl.replace(/\/api$/, '');

  it('GET / trả trang HTML', async () => {
    const res = await fetch(`${root()}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toContain('<title>Sổ tiền</title>');
  });

  it.each([['/dashboard.js', 'javascript'], ['/dashboard.css', 'text/css']])('GET %s', async (path, type) => {
    const res = await fetch(`${root()}${path}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain(type);
  });

  it('API vẫn nằm dưới /api', async () => {
    expect((await call('GET', '/health')).status).toBe(200);
  });
});

describe('Giao dịch: ghi nhanh, xem, sửa, xóa', () => {
  it('ghi nhanh -> trả giao dịch, ngân sách và câu trả lời của trợ lý', async () => {
    const userId = await createUser('quick@example.com');
    await call('PUT', `/users/${userId}/budgets/FOOD`, { monthlyLimit: 50_000 });

    const res = await call('POST', `/users/${userId}/transactions/quick`, { text: '45k cơm tấm' });
    expect(res.status).toBe(201);
    expect(res.body.transaction).toMatchObject({ amount: 45_000, direction: 'EXPENSE', category: 'FOOD', description: 'cơm tấm' });
    expect(res.body.budget).toMatchObject({ category: 'FOOD', status: 'WARNING', percentUsed: 90 });
    expect(res.body.reply).toBe('Đã ghi 45.000đ vào ăn uống, hôm nay. Ăn uống đã dùng 90% hạn mức, còn 5.000đ.');

    const list = await call('GET', `/users/${userId}/transactions?month=${res.body.month}`);
    expect(list.status).toBe(200);
    expect(list.body.transactions).toHaveLength(1);
    expect(list.body.transactions[0].id).toBe(res.body.transaction.id);
  });

  it('ghi nhanh: 400 khi không có số tiền, 404 khi user không tồn tại', async () => {
    const userId = await createUser('quick2@example.com');
    const bad = await call('POST', `/users/${userId}/transactions/quick`, { text: 'cơm tấm' });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toContain('Không tìm thấy số tiền');
    const nobody = await call('POST', '/users/00000000-0000-0000-0000-000000000000/transactions/quick', { text: '45k cơm' });
    expect(nobody.status).toBe(404);
  });

  it('sửa và xóa', async () => {
    const userId = await createUser('edit@example.com');
    const created = await call('POST', `/users/${userId}/transactions/quick`, { text: '45k cơm tấm 02/11' });
    const id = created.body.transaction.id;

    const patched = await call('PATCH', `/users/${userId}/transactions/${id}`, { amount: '50k', category: 'Đi lại' });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ id, amount: 50_000, category: 'TRANSPORT' });

    expect((await call('PATCH', `/users/${userId}/transactions/${id}`, { amount: 'abc' })).status).toBe(400);
    expect((await call('DELETE', `/users/${userId}/transactions/${id}`)).status).toBe(204);
    expect((await call('DELETE', `/users/${userId}/transactions/${id}`)).status).toBe(404);
    expect((await call('GET', `/users/${userId}/transactions?month=2026-11`)).body.transactions).toEqual([]);
  });

  it('không sửa được giao dịch của user khác', async () => {
    const a = await createUser('a@example.com');
    const b = await createUser('b@example.com');
    const created = await call('POST', `/users/${a}/transactions/quick`, { text: '45k cơm' });
    const res = await call('PATCH', `/users/${b}/transactions/${created.body.transaction.id}`, { amount: 1 });
    expect(res.status).toBe(404);
  });
});
