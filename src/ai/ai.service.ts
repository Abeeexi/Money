import { Injectable, Logger } from '@nestjs/common';
import { Persona } from '../data/user.store';
import { LedgerEntry, MonthKey } from '../logic/logic.types';
import { MonthlyReport, MonthlyReportService } from '../logic/monthly-report.service';
import { UserService } from '../logic/user.service';
import { AiProvider } from './ai.provider';
import { ClassificationItem, InsightContext, InsightResult } from './ai.types';
import { parseClassificationResponse, parseInsightResponse } from './parse';
import { buildClassificationPrompt, buildInsightPrompt } from './prompts';
import { generateRuleInsights } from './rule-insights';

@Injectable()
export class AiOptions {
  /** Thời gian chờ tối đa cho mỗi lần gọi model. */
  timeoutMs = 15_000;
  /** Số giao dịch tối đa mỗi lần gọi phân loại. */
  classifyBatchSize = 50;
  /** Trần tổng số giao dịch gửi phân loại mỗi báo cáo (giới hạn chi phí). */
  classifyMaxItems = 200;
}

export interface MonthlyInsight extends InsightResult {
  month: MonthKey;
  persona: Persona;
  /** Tên provider đã sinh nội dung, hoặc "fallback" nếu AI lỗi và dùng rule thay thế. */
  generatedBy: string;
  /** Số liệu mà nhận xét dựa vào (đã áp phân loại AI). */
  report: MonthlyReport;
}

class AiTimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AiTimeoutError(`AI không phản hồi sau ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly provider: AiProvider,
    private readonly users: UserService,
    private readonly reports: MonthlyReportService,
    private readonly options: AiOptions,
  ) {}

  /**
   * Nhờ AI phân loại giao dịch còn UNCATEGORIZED (có mô tả). Không sửa mảng gốc.
   * AI lỗi hoặc trả output sai thì giữ nguyên UNCATEGORIZED — không bao giờ làm hỏng báo cáo.
   */
  async classifyUncategorized<T extends LedgerEntry>(entries: T[]): Promise<T[]> {
    const result = [...entries];
    const targets = entries
      .map((e, ref) => ({ e, ref }))
      .filter(({ e }) => e.category === 'UNCATEGORIZED' && e.description)
      .slice(0, this.options.classifyMaxItems);

    for (let i = 0; i < targets.length; i += this.options.classifyBatchSize) {
      const items: ClassificationItem[] = targets
        .slice(i, i + this.options.classifyBatchSize)
        .map(({ e, ref }) => ({ ref, description: e.description as string, amount: e.amount, direction: e.direction }));
      try {
        const raw = await withTimeout(this.provider.complete(buildClassificationPrompt(items)), this.options.timeoutMs);
        for (const r of parseClassificationResponse(raw, items)) {
          result[r.ref] = { ...result[r.ref], category: r.category };
        }
      } catch (err) {
        this.logger.warn(`Phân loại AI thất bại, giữ UNCATEGORIZED: ${(err as Error).message}`);
      }
    }
    return result;
  }

  async generateMonthlyInsights(userId: string, month: MonthKey): Promise<MonthlyInsight> {
    const user = await this.users.get(userId);
    const report = await this.reports.getReport(userId, month, {
      classify: (entries) => this.classifyUncategorized(entries),
    });

    const ctx: InsightContext = {
      month,
      persona: user.profile.persona,
      monthlyIncome: user.profile.monthlyIncome,
      monthlySavingGoal: user.profile.monthlySavingGoal,
      summary: report.summary,
      budgets: report.budgets,
    };

    let content: InsightResult;
    let generatedBy = this.provider.name;
    try {
      const raw = await withTimeout(this.provider.complete(buildInsightPrompt(ctx)), this.options.timeoutMs);
      content = parseInsightResponse(raw);
    } catch (err) {
      this.logger.warn(`Sinh nhận xét AI thất bại, dùng rule thay thế: ${(err as Error).message}`);
      content = generateRuleInsights(ctx);
      generatedBy = 'fallback';
    }

    return { month, persona: ctx.persona, generatedBy, ...content, report };
  }
}
