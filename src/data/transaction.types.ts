// Kiểu dữ liệu của lớp data. Giá trị enum khớp 1-1 với enum trong prisma/schema.prisma
// (để lớp này chạy và test được mà không phụ thuộc Prisma Client đã generate).

export const CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'SHOPPING',
  'BILLS',
  'HOUSING',
  'ENTERTAINMENT',
  'HEALTH',
  'EDUCATION',
  'TRANSFER',
  'SALARY',
  /** Khoản để dành (bỏ heo, gửi tiết kiệm): không tính là chi tiêu. */
  'SAVING',
  'OTHER',
  'UNCATEGORIZED',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const SOURCES = ['MANUAL', 'CSV', 'BANK', 'EWALLET'] as const;
export type TransactionSource = (typeof SOURCES)[number];

export const DIRECTIONS = ['EXPENSE', 'INCOME'] as const;
export type TransactionDirection = (typeof DIRECTIONS)[number];

/** Dữ liệu thô từ client / file import, chưa tin cậy. */
export interface RawTransaction {
  id?: string | number | null;
  /** Số (đồng) hoặc chuỗi như "150.000đ", "1,5tr", "-50k". Số âm = chi. */
  amount: unknown;
  category?: string | null;
  /** ISO 8601, "dd/mm/yyyy[ HH:mm[:ss]]", epoch (giây hoặc ms), hoặc Date. */
  timestamp: unknown;
  source: unknown;
  description?: string | null;
  /** Nếu có thì ưu tiên hơn dấu của amount. */
  direction?: string | null;
}

/** Giao dịch đã chuẩn hóa, sẵn sàng cho logic/, ai/ và lưu DB. */
export interface NormalizedTransaction {
  userId: string;
  externalId: string | null;
  /** Số nguyên dương, đơn vị đồng. */
  amount: number;
  direction: TransactionDirection;
  category: Category;
  rawCategory: string | null;
  description: string | null;
  occurredAt: Date;
  source: TransactionSource;
}

export type Result<T> = { ok: true; value: T } | { ok: false; errors: string[] };
