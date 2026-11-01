import { Injectable } from '@nestjs/common';
import { normalizeBatch } from './normalize-transaction';
import { TransactionStore } from './transaction.store';
import { RawTransaction } from './transaction.types';

export interface IngestReport {
  received: number;
  saved: number;
  /** Hợp lệ nhưng đã có trong DB (cùng source + externalId). */
  skippedDuplicates: number;
  rejected: { index: number; errors: string[] }[];
}

/** Điểm vào của lớp data: nhận dữ liệu thô -> chuẩn hóa -> lưu. */
@Injectable()
export class TransactionIngestService {
  constructor(private readonly store: TransactionStore) {}

  async ingest(userId: string, rows: RawTransaction[]): Promise<IngestReport> {
    const { valid, rejected } = normalizeBatch(rows, userId);
    const saved = await this.store.saveMany(valid);
    return {
      received: rows.length,
      saved,
      skippedDuplicates: valid.length - saved,
      rejected,
    };
  }
}
