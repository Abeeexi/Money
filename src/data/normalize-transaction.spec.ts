import { normalizeBatch, normalizeSource, normalizeTransaction } from './normalize-transaction';
import { RawTransaction } from './transaction.types';

const USER = '11111111-1111-1111-1111-111111111111';

const base: RawTransaction = {
  id: 'tx-1',
  amount: '-45.000đ',
  category: 'Ăn uống',
  timestamp: '01/11/2026 12:30',
  source: 'MoMo',
  description: '  Cơm   trưa  ',
};

describe('normalizeSource', () => {
  it.each([
    ['MANUAL', 'MANUAL'],
    ['csv', 'CSV'],
    ['Ngân hàng', 'BANK'],
    ['MoMo', 'EWALLET'],
    ['ZaloPay', 'EWALLET'],
  ])('%p -> %s', (input, expected) => {
    expect(normalizeSource(input)).toBe(expected);
  });

  it('trả null với nguồn lạ', () => {
    expect(normalizeSource('paypal')).toBeNull();
    expect(normalizeSource(undefined)).toBeNull();
  });
});

describe('normalizeTransaction', () => {
  it('chuẩn hóa đầy đủ một giao dịch chi', () => {
    const r = normalizeTransaction(base, USER);
    expect(r).toEqual({
      ok: true,
      value: {
        userId: USER,
        externalId: 'tx-1',
        amount: 45000,
        direction: 'EXPENSE',
        category: 'FOOD',
        rawCategory: 'Ăn uống',
        description: 'Cơm trưa',
        occurredAt: new Date('2026-11-01T05:30:00.000Z'),
        source: 'EWALLET',
      },
    });
  });

  it('direction tường minh ưu tiên hơn dấu số tiền', () => {
    const r = normalizeTransaction({ ...base, amount: '-500k', direction: 'Thu' }, USER);
    expect(r.ok && r.value.direction).toBe('INCOME');
    expect(r.ok && r.value.amount).toBe(500000);
  });

  it('số dương + category lương -> INCOME', () => {
    const r = normalizeTransaction({ ...base, amount: '15tr', category: 'Lương' }, USER);
    expect(r.ok && r.value.direction).toBe('INCOME');
  });

  it('số dương không rõ chiều -> mặc định EXPENSE', () => {
    const r = normalizeTransaction({ ...base, amount: 30000 }, USER);
    expect(r.ok && r.value.direction).toBe('EXPENSE');
  });

  it('thiếu category -> UNCATEGORIZED, thiếu id -> externalId null', () => {
    const r = normalizeTransaction({ ...base, id: null, category: undefined }, USER);
    expect(r.ok && r.value.category).toBe('UNCATEGORIZED');
    expect(r.ok && r.value.externalId).toBeNull();
    expect(r.ok && r.value.rawCategory).toBeNull();
  });

  it('id dạng số được đổi thành chuỗi', () => {
    const r = normalizeTransaction({ ...base, id: 98765 }, USER);
    expect(r.ok && r.value.externalId).toBe('98765');
  });

  it('gom tất cả lỗi thay vì dừng ở lỗi đầu tiên', () => {
    const r = normalizeTransaction(
      { amount: 'abc', timestamp: '31/02/2026', source: 'paypal', direction: 'lung tung' },
      USER,
    );
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors).toHaveLength(4);
  });
});

describe('normalizeBatch', () => {
  it('tách bản ghi hợp lệ / lỗi và loại trùng trong lô', () => {
    const rows: RawTransaction[] = [
      base,
      { ...base, amount: 'abc' },
      { ...base }, // trùng id tx-1 cùng nguồn
      { ...base, source: 'bank' }, // cùng id nhưng khác nguồn -> hợp lệ
      { ...base, id: null }, // không có id -> không dedupe được, vẫn nhận
      { ...base, id: null },
    ];
    const r = normalizeBatch(rows, USER);
    expect(r.valid).toHaveLength(4);
    expect(r.rejected.map((x) => x.index)).toEqual([1, 2]);
    expect(r.rejected[1].errors[0]).toContain('Trùng');
  });

  it('lô rỗng', () => {
    expect(normalizeBatch([], USER)).toEqual({ valid: [], rejected: [] });
  });
});
