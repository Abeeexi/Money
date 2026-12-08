import { InMemoryBudgetStore, InMemoryTransactionStore } from '../testing/in-memory.stores';
import { MonthlyReportService } from './monthly-report.service';
import { QuickEntryError } from './quick-entry';
import { TransactionNotFoundError, TransactionService, TransactionValidationError } from './transaction.service';

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-11-02T10:00:00+07:00');

async function setup() {
  const txs = new InMemoryTransactionStore();
  const budgets = new InMemoryBudgetStore();
  const service = new TransactionService(txs, new MonthlyReportService(txs, budgets));
  await budgets.upsert(U1, { category: 'FOOD', monthlyLimit: 100_000 });
  return { service, txs };
}

describe('TransactionService.quickAdd', () => {
  it('lưu giao dịch và trả tình trạng ngân sách của nhóm đó', async () => {
    const { service } = await setup();
    await service.quickAdd(U1, '60k bún chả', undefined, NOW);
    const r = await service.quickAdd(U1, '45k cơm tấm', undefined, NOW);

    expect(r.transaction).toMatchObject({
      id: expect.any(String), amount: 45_000, direction: 'EXPENSE', category: 'FOOD',
      description: 'cơm tấm', source: 'MANUAL',
    });
    expect(r.month).toBe('2026-11');
    expect(r.budget).toMatchObject({ category: 'FOOD', spent: 105_000, status: 'EXCEEDED' });
  });

  it('nhóm chưa đặt ngân sách -> budget null', async () => {
    const { service } = await setup();
    expect((await service.quickAdd(U1, '30k gửi xe', undefined, NOW)).budget).toBeNull();
  });

  it('nhóm chọn tay (mã hoặc tiếng Việt)', async () => {
    const { service } = await setup();
    expect((await service.quickAdd(U1, '45k cơm', 'Giải trí', NOW)).transaction.category).toBe('ENTERTAINMENT');
    expect((await service.quickAdd(U1, '45k cơm', 'SHOPPING', NOW)).transaction.category).toBe('SHOPPING');
  });

  it('lỗi: câu không có số tiền, nhóm lạ, text không phải chuỗi', async () => {
    const { service } = await setup();
    await expect(service.quickAdd(U1, 'cơm tấm', undefined, NOW)).rejects.toThrow(QuickEntryError);
    await expect(service.quickAdd(U1, '45k cơm', 'nhóm lạ', NOW)).rejects.toThrow(TransactionValidationError);
    await expect(service.quickAdd(U1, 45000, undefined, NOW)).rejects.toThrow(TransactionValidationError);
  });
});

describe('TransactionService.list / update / remove', () => {
  it('liệt kê theo tháng, mới nhất trước, có gợi ý nhóm cho khoản chưa phân loại', async () => {
    const { service } = await setup();
    await service.quickAdd(U1, '45k mì cay 01/11', 'chưa phân loại', NOW);
    await service.quickAdd(U1, '35k cơm 02/11', 'chưa phân loại', NOW);
    await service.quickAdd(U1, '99k phim 15/10', undefined, NOW); // tháng 10

    const list = await service.list(U1, '2026-11');
    expect(list.map((t) => [t.description, t.category, t.suggestedCategory])).toEqual([
      ['cơm', 'UNCATEGORIZED', 'FOOD'],
      ['mì cay', 'UNCATEGORIZED', null],
    ]);
  });

  it('sửa: chuẩn hóa từng trường', async () => {
    const { service } = await setup();
    const { transaction } = await service.quickAdd(U1, '45k cơm', undefined, NOW);
    const updated = await service.update(U1, transaction.id, {
      amount: '50.000đ',
      category: 'Đi lại',
      description: '  Grab   về nhà ',
      timestamp: '01/11/2026 20:00',
    });
    expect(updated).toMatchObject({
      amount: 50_000,
      category: 'TRANSPORT',
      description: 'Grab về nhà',
      occurredAt: new Date('2026-11-01T13:00:00.000Z'),
      direction: 'EXPENSE',
    });
    expect((await service.update(U1, transaction.id, { direction: 'thu' })).direction).toBe('INCOME');
  });

  it('sửa: gom lỗi, từ chối body rỗng', async () => {
    const { service } = await setup();
    const { transaction } = await service.quickAdd(U1, '45k cơm', undefined, NOW);
    await expect(service.update(U1, transaction.id, {})).rejects.toThrow('Không có trường nào để sửa');
    await expect(
      service.update(U1, transaction.id, { amount: 'abc', category: 'xyz', direction: 'ngang' }),
    ).rejects.toThrow(/Không đọc được số tiền.*Nhóm không hợp lệ.*Chiều giao dịch không hợp lệ/);
  });

  it('không sửa/xóa được giao dịch của người khác hoặc id sai', async () => {
    const { service } = await setup();
    const { transaction } = await service.quickAdd(U1, '45k cơm', undefined, NOW);
    await expect(service.update(U2, transaction.id, { amount: 1 })).rejects.toThrow(TransactionNotFoundError);
    await expect(service.remove(U2, transaction.id)).rejects.toThrow(TransactionNotFoundError);
    await expect(service.remove(U1, 'khong-phai-uuid')).rejects.toThrow(TransactionNotFoundError);
  });

  it('xóa', async () => {
    const { service, txs } = await setup();
    const { transaction } = await service.quickAdd(U1, '45k cơm', undefined, NOW);
    await service.remove(U1, transaction.id);
    expect(txs.rows).toHaveLength(0);
    await expect(service.remove(U1, transaction.id)).rejects.toThrow(TransactionNotFoundError);
  });
});
