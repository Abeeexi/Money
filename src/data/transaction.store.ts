import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { NormalizedTransaction } from './transaction.types';

/** Cổng lưu trữ — tách khỏi Prisma để test ingest không cần DB. */
export abstract class TransactionStore {
  /** Lưu các giao dịch, bỏ qua bản đã tồn tại. Trả về số bản ghi thực sự được thêm. */
  abstract saveMany(rows: NormalizedTransaction[]): Promise<number>;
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
}
