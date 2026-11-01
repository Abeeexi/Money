export class MoneyOverflowError extends Error {}

/** Cộng số nguyên (đồng) có kiểm tra tràn. */
export function addMoney(a: number, b: number): number {
  const sum = a + b;
  if (!Number.isSafeInteger(sum)) throw new MoneyOverflowError('Tổng số tiền vượt giới hạn an toàn');
  return sum;
}

/** Hạn mức hợp lệ: số nguyên dương (đồng). */
export function isValidLimit(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}
