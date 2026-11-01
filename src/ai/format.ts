/** 2100000 -> "2.100.000đ". Chỉ nhận số nguyên; không dùng toLocaleString để kết quả giống nhau mọi máy. */
export function formatVnd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.abs(Math.trunc(amount)));
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
}

/** Phần trăm làm tròn xuống, tính bằng số nguyên. total <= 0 -> 0. */
export function percentOf(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.floor((part * 100) / total);
}
