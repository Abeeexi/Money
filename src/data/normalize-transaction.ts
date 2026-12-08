import { parseAmountVnd } from './normalize-amount';
import { normalizeCategory } from './normalize-category';
import { parseTimestamp } from './normalize-timestamp';
import { cleanText, foldVietnamese } from './text.util';
import {
  NormalizedTransaction,
  RawTransaction,
  Result,
  SOURCES,
  TransactionDirection,
  TransactionSource,
} from './transaction.types';

const SOURCE_ALIASES: Record<string, TransactionSource> = {
  manual: 'MANUAL', 'nhap tay': 'MANUAL',
  csv: 'CSV', excel: 'CSV', file: 'CSV',
  bank: 'BANK', 'ngan hang': 'BANK', sms: 'BANK',
  ewallet: 'EWALLET', 'e-wallet': 'EWALLET', 'vi': 'EWALLET', 'vi dien tu': 'EWALLET',
  momo: 'EWALLET', zalopay: 'EWALLET', shopeepay: 'EWALLET', vnpay: 'EWALLET',
};

const DIRECTION_ALIASES: Record<string, TransactionDirection> = {
  expense: 'EXPENSE', chi: 'EXPENSE', out: 'EXPENSE', debit: 'EXPENSE',
  income: 'INCOME', thu: 'INCOME', in: 'INCOME', credit: 'INCOME',
};

/** "chi" / "thu" / "expense" / "INCOME"... -> enum; không nhận ra -> null. */
export function normalizeDirection(raw: unknown): TransactionDirection | null {
  if (typeof raw !== 'string') return null;
  const key = foldVietnamese(raw);
  return DIRECTION_ALIASES[key] ?? null;
}

export function normalizeSource(raw: unknown): TransactionSource | null {
  if (typeof raw !== 'string') return null;
  const key = foldVietnamese(raw);
  const upper = key.toUpperCase();
  if ((SOURCES as readonly string[]).includes(upper)) return upper as TransactionSource;
  return SOURCE_ALIASES[key] ?? null;
}

/**
 * Chuẩn hóa 1 giao dịch thô. Không throw: gom mọi lỗi để báo lại cho client.
 * Chiều tiền: `direction` (nếu có) > dấu của amount > category SALARY = thu > mặc định là chi.
 */
export function normalizeTransaction(
  raw: RawTransaction,
  userId: string,
): Result<NormalizedTransaction> {
  const errors: string[] = [];
  const attempt = <T>(fn: () => T): T | undefined => {
    try {
      return fn();
    } catch (e) {
      errors.push((e as Error).message);
      return undefined;
    }
  };

  const signedAmount = attempt(() => parseAmountVnd(raw.amount));
  const occurredAt = attempt(() => parseTimestamp(raw.timestamp));

  const source = normalizeSource(raw.source);
  if (!source) errors.push(`Nguồn dữ liệu không hợp lệ: "${String(raw.source)}"`);

  let explicitDirection: TransactionDirection | undefined;
  if (raw.direction != null && raw.direction !== '') {
    explicitDirection = DIRECTION_ALIASES[foldVietnamese(String(raw.direction))];
    if (!explicitDirection) errors.push(`Chiều giao dịch không hợp lệ: "${raw.direction}"`);
  }

  if (errors.length > 0 || signedAmount === undefined || !occurredAt || !source) {
    return { ok: false, errors };
  }

  const category = normalizeCategory(raw.category);
  const direction: TransactionDirection =
    explicitDirection ??
    (signedAmount < 0 ? 'EXPENSE' : category === 'SALARY' ? 'INCOME' : 'EXPENSE');

  const externalId = raw.id == null ? null : cleanText(String(raw.id), 128);

  return {
    ok: true,
    value: {
      userId,
      externalId,
      amount: Math.abs(signedAmount),
      direction,
      category,
      rawCategory: cleanText(raw.category, 100),
      description: cleanText(raw.description),
      occurredAt,
      source,
    },
  };
}

export interface BatchResult {
  valid: NormalizedTransaction[];
  rejected: { index: number; errors: string[] }[];
}

/** Chuẩn hóa cả lô; loại bản ghi trùng (cùng source + externalId) trong cùng lô. */
export function normalizeBatch(rows: RawTransaction[], userId: string): BatchResult {
  const result: BatchResult = { valid: [], rejected: [] };
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const r = normalizeTransaction(row, userId);
    if (!r.ok) {
      result.rejected.push({ index, errors: r.errors });
      return;
    }
    if (r.value.externalId) {
      const key = `${r.value.source}:${r.value.externalId}`;
      if (seen.has(key)) {
        result.rejected.push({ index, errors: [`Trùng giao dịch trong lô: ${r.value.externalId}`] });
        return;
      }
      seen.add(key);
    }
    result.valid.push(r.value);
  });

  return result;
}
