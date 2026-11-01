/** BigInt từ DB -> number. Báo lỗi nếu vượt Number.MAX_SAFE_INTEGER thay vì âm thầm sai số. */
export function bigintToSafeNumber(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) {
    throw new RangeError(`Số tiền ${value.toString()} vượt giới hạn xử lý an toàn`);
  }
  return n;
}
