import { BadRequestException, Body, Controller, Param, Post } from '@nestjs/common';
import { IngestReport, TransactionIngestService } from '../data/transaction-ingest.service';
import { RawTransaction } from '../data/transaction.types';
import { UserService } from '../logic/user.service';
import { requireObject } from './request.util';

export const MAX_BATCH_SIZE = 1000;

@Controller('users/:userId/transactions')
export class TransactionsController {
  constructor(
    private readonly users: UserService,
    private readonly ingest: TransactionIngestService,
  ) {}

  /**
   * POST /api/users/:userId/transactions  { transactions: [...] }
   * Nhận một phần: bản hợp lệ được lưu, bản lỗi nằm trong `rejected` kèm lý do.
   */
  @Post()
  async create(@Param('userId') userId: string, @Body() body: unknown): Promise<IngestReport> {
    const rows = requireObject(body).transactions;
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new BadRequestException('transactions phải là mảng có ít nhất 1 phần tử');
    }
    if (rows.length > MAX_BATCH_SIZE) {
      throw new BadRequestException(`Tối đa ${MAX_BATCH_SIZE} giao dịch mỗi lần gửi`);
    }
    const badIndex = rows.findIndex((r) => typeof r !== 'object' || r === null || Array.isArray(r));
    if (badIndex !== -1) {
      throw new BadRequestException(`transactions[${badIndex}] phải là object`);
    }

    await this.users.ensureExists(userId);
    return this.ingest.ingest(userId, rows as RawTransaction[]);
  }
}
