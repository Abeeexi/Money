import { normalizeCategory } from './normalize-category';

describe('normalizeCategory', () => {
  it.each([
    ['Ăn uống', 'FOOD'],
    ['  ĂN   UỐNG ', 'FOOD'],
    ['an uong', 'FOOD'],
    ['Cà phê', 'FOOD'],
    ['FOOD', 'FOOD'],
    ['food', 'FOOD'],
    ['Di chuyển', 'TRANSPORT'],
    ['Tiền trọ', 'HOUSING'],
    ['Điện nước', 'BILLS'],
    ['Lương', 'SALARY'],
    ['Học phí', 'EDUCATION'],
    ['Khác', 'OTHER'],
    ['Để dành', 'SAVING'],
    ['Tiết kiệm', 'SAVING'],
    ['saving', 'SAVING'],
    ['uncategorized', 'UNCATEGORIZED'],
  ])('%p -> %s', (input, expected) => {
    expect(normalizeCategory(input)).toBe(expected);
  });

  it.each([[undefined], [null], [''], ['   '], ['nhãn lạ chưa biết'], [123]])(
    '%p -> UNCATEGORIZED (để logic/ai phân loại sau)',
    (input) => {
      expect(normalizeCategory(input)).toBe('UNCATEGORIZED');
    },
  );
});
