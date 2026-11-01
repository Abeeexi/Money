import { Category, TransactionDirection } from '../data/transaction.types';
import { LedgerEntry } from './logic.types';

/** Tạo nhanh LedgerEntry cho test. `at` là chuỗi ISO có múi giờ. */
export function entry(
  amount: number,
  category: Category,
  at: string,
  direction: TransactionDirection = 'EXPENSE',
  description: string | null = null,
): LedgerEntry {
  return { amount, category, direction, description, occurredAt: new Date(at) };
}
