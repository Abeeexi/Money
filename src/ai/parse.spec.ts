import { ClassificationItem } from './ai.types';
import { AiOutputError, parseClassificationResponse, parseInsightResponse } from './parse';

describe('parseInsightResponse', () => {
  const good = { headline: 'Ổn', insights: ['A'], recommendations: ['B'] };

  it('đọc JSON hợp lệ', () => {
    expect(parseInsightResponse(JSON.stringify(good))).toEqual(good);
  });

  it('đọc JSON bọc trong ```json ... ```', () => {
    expect(parseInsightResponse('Đây là kết quả:\n```json\n' + JSON.stringify(good) + '\n```')).toEqual(good);
  });

  it('làm sạch: trim, gộp khoảng trắng, bỏ phần tử rỗng/không phải chuỗi, tối đa 5 ý', () => {
    const r = parseInsightResponse(
      JSON.stringify({
        headline: '  Cần   chú ý  ',
        insights: ['  a  ', '', 42, null, 'b', 'c', 'd', 'e', 'f'],
        recommendations: ['x'],
      }),
    );
    expect(r.headline).toBe('Cần chú ý');
    expect(r.insights).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('cắt câu quá dài', () => {
    const r = parseInsightResponse(JSON.stringify({ ...good, headline: 'x'.repeat(500) }));
    expect(r.headline).toHaveLength(200);
    expect(r.headline.endsWith('…')).toBe(true);
  });

  it.each([
    ['không phải JSON'],
    ['null'],
    ['[]'],
    [JSON.stringify({ insights: ['a'], recommendations: ['b'] })],
    [JSON.stringify({ headline: 'h', insights: 'a', recommendations: ['b'] })],
    [JSON.stringify({ headline: 'h', insights: [], recommendations: ['b'] })],
    [JSON.stringify({ headline: 'h', insights: ['a'], recommendations: ['', '  '] })],
  ])('từ chối output sai: %s', (raw) => {
    expect(() => parseInsightResponse(raw)).toThrow(AiOutputError);
  });
});

describe('parseClassificationResponse', () => {
  const items: ClassificationItem[] = [
    { ref: 0, description: 'Cơm tấm', amount: 40_000, direction: 'EXPENSE' },
    { ref: 3, description: 'Tiền thưởng', amount: 2_000_000, direction: 'INCOME' },
    { ref: 7, description: 'abc', amount: 10_000, direction: 'EXPENSE' },
  ];
  const parse = (results: unknown) => parseClassificationResponse(JSON.stringify({ results }), items);

  it('giữ kết quả hợp lệ', () => {
    expect(parse([{ ref: 0, category: 'FOOD' }, { ref: 3, category: 'SALARY' }])).toEqual([
      { ref: 0, category: 'FOOD' },
      { ref: 3, category: 'SALARY' },
    ]);
  });

  it('bỏ: ref không tồn tại, category bịa, null, UNCATEGORIZED, ref trùng, khoản chi gán SALARY', () => {
    expect(
      parse([
        { ref: 99, category: 'FOOD' },
        { ref: 0, category: 'ĂN_UỐNG' },
        { ref: 0, category: 'food' },
        { ref: 7, category: null },
        { ref: 7, category: 'UNCATEGORIZED' },
        { ref: 0, category: 'FOOD' },
        { ref: 0, category: 'SHOPPING' }, // trùng ref 0 -> bỏ
        { ref: '3', category: 'SALARY' },
        'rác',
        null,
      ]),
    ).toEqual([{ ref: 0, category: 'FOOD' }]);
    expect(parse([{ ref: 7, category: 'SALARY' }])).toEqual([]);
  });

  it.each([['oops'], [JSON.stringify({ result: [] })], [JSON.stringify(null)]])('từ chối %s', (raw) => {
    expect(() => parseClassificationResponse(raw, items)).toThrow(AiOutputError);
  });
});
