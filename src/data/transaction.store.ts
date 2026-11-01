import { Injectable } from '@nestjs/common';
import { bigintToSafeNumber } from './money.convert';
import { PrismaService } from './prisma.service';
import { NormalizedTransaction } from './transaction.types';

/** Các trường cần cho phân tích (rule engine, AI). */
export type StoredTransaction = Pick<
  NormalizedTransaction,
  'amount' | 'direction' | 'category' | 'description' | 'occurredAt'
>;

/** Cổng lưu trữ — tách khỏi Prisma để test không cần DB. */
export abstract class TransactionStore {
  /** Lưu các giao dịch, bỏ qua bản đã tồn tại. Trả về số bản ghi thực sự được thêm. */
  abstract saveMany(rows: NormalizedTransaction[]): Promise<number>;

  /** Giao dịch của user có occurredAt trong [start, end). */
  abstract findByUserInRange(userId: string, start: Date, end: Date): Promise<StoredTransaction[]>;
}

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

  async findByUserInRange(userId: string, start: Date, end: Date): Promise<StoredTransaction[]> {
    const rows = await this.prisma.transaction.findMany({
      where: { userId, occurredAt: { gte: start, lt: end } },
      select: { amount: true, direction: true, category: true, description: true, occurredAt: true },
      orderBy: { occurredAt: 'asc' },
    });
    return rows.map((r) => ({ ...r, amount: bigintToSafeNumber(r.amount) }));
  }
}
