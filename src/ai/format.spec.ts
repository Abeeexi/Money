import { formatVnd, percentOf } from './format';

describe('formatVnd', () => {
  it.each([
    [0, '0đ'],
    [999, '999đ'],
    [1_000, '1.000đ'],
    [45_000, '45.000đ'],
    [2_100_000, '2.100.000đ'],
    [1_234_567_890, '1.234.567.890đ'],
    [-200_000, '-200.000đ'],
  ])('%d -> %s', (n, expected) => {
    expect(formatVnd(n)).toBe(expected);
  });
});

describe('percentOf', () => {
  it.each([
    [850_000, 1_000_000, 85],
    [2_100_000, 2_000_000, 105],
    [1, 3, 33], // làm tròn xuống
    [5, 0, 0], // tránh chia cho 0
  ])('%d / %d -> %d%%', (part, total, expected) => {
    expect(percentOf(part, total)).toBe(expected);
  });
});
