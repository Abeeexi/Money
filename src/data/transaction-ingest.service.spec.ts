import { InMemoryTransactionStore as InMemoryStore } from '../testing/in-memory.stores';
import { TransactionIngestService } from './transaction-ingest.service';

describe('TransactionIngestService', () => {
  const USER = '11111111-1111-1111-1111-111111111111';
  const rows = [
    { id: 'a', amount: '-50k', timestamp: '01/11/2026', source: 'momo', category: 'Ăn uống' },
    { id: 'b', amount: 'sai', timestamp: '01/11/2026', source: 'momo' },
    { id: 'c', amount: '15tr', timestamp: '2026-11-01', source: 'bank', category: 'Lương' },
  ];

  it('chuẩn hóa, lưu bản hợp lệ và báo cáo bản lỗi', async () => {
    const store = new InMemoryStore();
    const report = await new TransactionIngestService(store).ingest(USER, rows);

    expect(report.received).toBe(3);
    expect(report.saved).toBe(2);
    expect(report.skippedDuplicates).toBe(0);
    expect(report.rejected.map((r) => r.index)).toEqual([1]);
    expect(store.rows.map((r) => [r.amount, r.direction, r.category])).toEqual([
      [50000, 'EXPENSE', 'FOOD'],
      [15000000, 'INCOME', 'SALARY'],
    ]);
  });

  it('import lại cùng dữ liệu không tạo bản ghi trùng', async () => {
    const service = new TransactionIngestService(new InMemoryStore());
    await service.ingest(USER, rows);
    const second = await service.ingest(USER, rows);

    expect(second.saved).toBe(0);
    expect(second.skippedDuplicates).toBe(2);
  });
});
