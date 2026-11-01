import { AmountParseError, parseAmountVnd } from './normalize-amount';

describe('parseAmountVnd', () => {
  it.each([
    [150000, 150000],
    [-50000, -50000],
    ['150000', 150000],
    ['150.000', 150000],
    ['150,000', 150000],
    ['1.234.567', 1234567],
    ['150.000đ', 150000],
    ['150.000 đ', 150000],
    ['150.000 VNĐ', 150000],
    ['VND 150,000', 150000],
    ['150000₫', 150000],
    ['200 nghìn đồng', 200000],
    ['150000.00', 150000],
    ['1.234.567,00', 1234567],
    ['50k', 50000],
    ['50K', 50000],
    ['50 nghìn', 50000],
    ['1,5tr', 1500000],
    ['1.5 triệu', 1500000],
    ['2.25tr', 2250000],
    ['3tr', 3000000],
    ['2 tỷ', 2000000000],
    ['-35k', -35000],
    ['- 120.000đ', -120000],
  ])('%p -> %p', (input, expected) => {
    expect(parseAmountVnd(input)).toBe(expected);
  });

  it.each([
    [0, 'khác 0'],
    ['0đ', 'khác 0'],
    [150000.5, 'số nguyên'],
    [Number.NaN, 'số nguyên'],
    ['150000.50', 'lẻ đồng'],
    ['1.2345k', 'lẻ đồng'],
    ['abc', 'Không đọc được'],
    ['', 'Không đọc được'],
    ['1.23.456', 'Không đọc được'],
    ['1,234.567', 'Không đọc được'],
    ['99999999999999999999', 'quá lớn'],
  ])('từ chối %p', (input, message) => {
    expect(() => parseAmountVnd(input)).toThrow(AmountParseError);
    expect(() => parseAmountVnd(input)).toThrow(message);
  });

  it('từ chối kiểu không phải số/chuỗi', () => {
    expect(() => parseAmountVnd(null)).toThrow(AmountParseError);
    expect(() => parseAmountVnd({ amount: 1 })).toThrow(AmountParseError);
  });
});
