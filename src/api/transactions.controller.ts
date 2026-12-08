import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IngestReport, TransactionIngestService } from '../data/transaction-ingest.service';
import { RawTransaction } from '../data/transaction.types';
import { monthKeyOf } from '../logic/month.util';
import { QuickAddResult, TransactionPatchInput, TransactionService, TransactionView } from '../logic/transaction.service';
import { UserService } from '../logic/user.service';
import { renderQuickAddReply } from '../presentation/quick-entry.template';
import { requireObject } from './request.util';
import { AuthGuard } from './auth.guard';

export const MAX_BATCH_SIZE = 1000;

@Controller('users/:userId/transactions')
@UseGuards(AuthGuard)
export class TransactionsController {
  constructor(
    private readonly users: UserService,
    private readonly ingest: TransactionIngestService,
    private readonly transactions: TransactionService,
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

  /** POST /api/users/:userId/transactions/quick  { text: "45k cơm tấm hôm qua", category? } */
  @Post('quick')
  async quick(@Param('userId') userId: string, @Body() body: unknown): Promise<QuickAddResult & { reply: string }> {
    const { text, category } = requireObject(body);
    await this.users.ensureExists(userId);
    const now = new Date();
    const result = await this.transactions.quickAdd(userId, text, category, now);
    return { ...result, reply: renderQuickAddReply(result, now) };
  }

  /** GET /api/users/:userId/transactions?month=YYYY-MM  (mới nhất trước; bỏ trống = tháng này) */
  @Get()
  async list(@Param('userId') userId: string, @Query('month') month?: string): Promise<{ transactions: TransactionView[] }> {
    await this.users.ensureExists(userId);
    return { transactions: await this.transactions.list(userId, month || monthKeyOf(new Date())) };
  }

  /** PATCH /api/users/:userId/transactions/:id  { amount?, direction?, category?, description?, timestamp? } */
  @Patch(':id')
  async update(@Param('userId') userId: string, @Param('id') id: string, @Body() body: unknown): Promise<TransactionView> {
    await this.users.ensureExists(userId);
    return this.transactions.update(userId, id, requireObject(body) as TransactionPatchInput);
  }

  /** DELETE /api/users/:userId/transactions/:id */
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('userId') userId: string, @Param('id') id: string): Promise<void> {
    await this.users.ensureExists(userId);
    await this.transactions.remove(userId, id);
  }
}
