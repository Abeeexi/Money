import { Injectable } from '@nestjs/common';
import { parseAmountVnd } from '../data/normalize-amount';
import { normalizeCategory } from '../data/normalize-category';
import { parseTimestamp } from '../data/normalize-timestamp';
import { normalizeDirection } from '../data/normalize-transaction';
import { cleanText, foldVietnamese } from '../data/text.util';
import { TransactionPatch, TransactionRecord, TransactionStore } from '../data/transaction.store';
import { Category } from '../data/transaction.types';
import { classifyByDescription } from './classify-by-keywords';
import { BudgetAlert, MonthKey } from './logic.types';
import { monthKeyOf, monthRange } from './month.util';
import { MonthlyReportService } from './monthly-report.service';
import { parseQuickEntry } from './quick-entry';

export class TransactionNotFoundError extends Error {}
export class TransactionValidationError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Giao dịch trả cho client. `suggestedCategory`: nhóm rule đoán được khi chưa phân loại. */
export interface TransactionView extends TransactionRecord {
  suggestedCategory: Category | null;
}

export interface TransactionPatchInput {
  amount?: unknown;
  direction?: unknown;
  category?: unknown;
  description?: unknown;
  timestamp?: unknown;
}

export interface QuickAddResult {
  transaction: TransactionView;
  /** Tháng (giờ VN) của giao dịch vừa ghi. */
  month: MonthKey;
  /** Tình trạng ngân sách của nhóm vừa ghi, null nếu nhóm chưa đặt ngân sách. */
  budget: BudgetAlert | null;
}

function toView(r: TransactionRecord): TransactionView {
  return {
    ...r,
    suggestedCategory: r.category === 'UNCATEGORIZED' ? classifyByDescription(r.description) : null,
  };
}

/** Category do người dùng chọn: phải nhận ra được (hoặc chọn tường minh "chưa phân loại"). */
function parseCategoryChoice(raw: unknown): Category {
  const cat = normalizeCategory(raw);
  const explicitUncategorized = typeof raw === 'string' && ['uncategorized', 'chua phan loai'].includes(foldVietnamese(raw));
  if (cat === 'UNCATEGORIZED' && !explicitUncategorized) {
    throw new TransactionValidationError(`Nhóm không hợp lệ: "${String(raw)}"`);
  }
  return cat;
}

@Injectable()
export class TransactionService {
  constructor(
    private readonly store: TransactionStore,
    private readonly reports: MonthlyReportService,
  ) {}

  /** Giao dịch trong tháng, mới nhất trước. */
  async list(userId: string, month: MonthKey): Promise<TransactionView[]> {
    const { start, end } = monthRange(month);
    const rows = await this.store.findByUserInRange(userId, start, end);
    return rows.reverse().map(toView);
  }

  async update(userId: string, id: string, input: TransactionPatchInput): Promise<TransactionView> {
    const patch = this.toPatch(input);
    const updated = UUID.test(id) ? await this.store.update(userId, id, patch) : null;
    if (!updated) throw new TransactionNotFoundError(`Không tìm thấy giao dịch: ${id}`);
    return toView(updated);
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!UUID.test(id) || !(await this.store.remove(userId, id))) {
      throw new TransactionNotFoundError(`Không tìm thấy giao dịch: ${id}`);
    }
  }

  /** Ghi nhanh từ một câu ("45k cơm tấm hôm qua"). `category` (tùy chọn) ghi đè nhóm tự đoán. */
  async quickAdd(userId: string, text: unknown, category: unknown, now: Date = new Date()): Promise<QuickAddResult> {
    if (typeof text !== 'string') throw new TransactionValidationError('text phải là chuỗi');
    const override = category === undefined || category === null || category === '' ? undefined : parseCategoryChoice(category);

    const entry = parseQuickEntry(text, now, override);
    const record = await this.store.create({
      userId,
      externalId: null,
      rawCategory: null,
      source: 'MANUAL',
      ...entry,
    });

    const month = monthKeyOf(record.occurredAt);
    const report = await this.reports.getReport(userId, month);
    const budget = report.budgets.find((b) => b.category === record.category) ?? null;
    return { transaction: toView(record), month, budget };
  }

  /** Chuẩn hóa dữ liệu sửa; gom mọi lỗi vào một thông báo. */
  private toPatch(input: TransactionPatchInput): TransactionPatch {
    const patch: TransactionPatch = {};
    const errors: string[] = [];
    const attempt = (fn: () => void) => {
      try {
        fn();
      } catch (e) {
        errors.push((e as Error).message);
      }
    };

    if (input.amount !== undefined) attempt(() => (patch.amount = Math.abs(parseAmountVnd(input.amount))));
    if (input.timestamp !== undefined) attempt(() => (patch.occurredAt = parseTimestamp(input.timestamp)));
    if (input.category !== undefined) attempt(() => (patch.category = parseCategoryChoice(input.category)));
    if (input.description !== undefined) {
      if (input.description !== null && typeof input.description !== 'string') errors.push('description phải là chuỗi');
      else patch.description = cleanText(input.description);
    }
    if (input.direction !== undefined) {
      const d = normalizeDirection(input.direction);
      if (d) patch.direction = d;
      else errors.push(`Chiều giao dịch không hợp lệ: "${String(input.direction)}"`);
    }

    if (errors.length > 0) throw new TransactionValidationError(errors.join('; '));
    if (Object.keys(patch).length === 0) throw new TransactionValidationError('Không có trường nào để sửa');
    return patch;
  }
}
