import { Injectable } from '@nestjs/common';
import { bigintToSafeNumber } from './money.convert';
import { PrismaService } from './prisma.service';
import { NormalizedTransaction, TransactionSource } from './transaction.types';

/** Các trường cần cho phân tích (rule engine, AI). */
export type StoredTransaction = Pick<
  NormalizedTransaction,
  'amount' | 'direction' | 'category' | 'description' | 'occurredAt'
>;

/** Một giao dịch đã lưu, kèm id để sửa/xóa. */
export type TransactionRecord = StoredTransaction & { id: string; source: TransactionSource };

/** Các trường được phép sửa. Giá trị đã được chuẩn hóa ở lớp trên. */
export type TransactionPatch = Partial<StoredTransaction>;

/** Cổng lưu trữ — tách khỏi Prisma để test không cần DB. */
export abstract class TransactionStore {
  /** Lưu các giao dịch, bỏ qua bản đã tồn tại. Trả về số bản ghi thực sự được thêm. */
  abstract saveMany(rows: NormalizedTransaction[]): Promise<number>;

  /** Lưu một giao dịch và trả về bản ghi (có id). */
  abstract create(row: NormalizedTransaction): Promise<TransactionRecord>;

  /** Giao dịch của user có occurredAt trong [start, end), cũ trước. */
  abstract findByUserInRange(userId: string, start: Date, end: Date): Promise<TransactionRecord[]>;

  /** Sửa giao dịch của đúng user đó. null nếu không có (hoặc thuộc user khác). */
  abstract update(userId: string, id: string, patch: TransactionPatch): Promise<TransactionRecord | null>;

  /** Xóa giao dịch của đúng user đó. false nếu không có. */
  abstract remove(userId: string, id: string): Promise<boolean>;
}

const RECORD_SELECT = {
  id: true,
  amount: true,
  direction: true,
  category: true,
  description: true,
  occurredAt: true,
  source: true,
} as const;

type RecordRow = { amount: bigint } & Omit<TransactionRecord, 'amount'>;
const toRecord = (r: RecordRow): TransactionRecord => ({ ...r, amount: bigintToSafeNumber(r.amount) });

@Injectable()
export class PrismaTransactionStore extends TransactionStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async saveMany(rows: NormalizedTransaction[]): Promise<number> {
    if (rows.length === 0) return 0;
    const { count } = await this.prisma.transaction.createMany({
      data: rows.map((r) => ({ ...r, amount: BigInt(r.amount) })),
      skipDuplicates: true, // dựa trên unique (user_id, source, external_id)
    });
    return count;
  }

  async create(row: NormalizedTransaction): Promise<TransactionRecord> {
    const created = await this.prisma.transaction.create({
      data: { ...row, amount: BigInt(row.amount) },
      select: RECORD_SELECT,
    });
    return toRecord(created);
  }

  async findByUserInRange(userId: string, start: Date, end: Date): Promise<TransactionRecord[]> {
    const rows = await this.prisma.transaction.findMany({
      where: { userId, occurredAt: { gte: start, lt: end } },
      select: RECORD_SELECT,
      orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toRecord);
  }

  async update(userId: string, id: string, patch: TransactionPatch): Promise<TransactionRecord | null> {
    const data = { ...patch, amount: patch.amount === undefined ? undefined : BigInt(patch.amount) };
    // updateMany để ràng buộc theo cả userId: không sửa được giao dịch của người khác
    const { count } = await this.prisma.transaction.updateMany({ where: { id, userId }, data });
    if (count === 0) return null;
    const row = await this.prisma.transaction.findFirst({ where: { id, userId }, select: RECORD_SELECT });
    return row ? toRecord(row) : null;
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.transaction.deleteMany({ where: { id, userId } });
    return count > 0;
  }
}
