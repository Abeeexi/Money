import { Injectable } from '@nestjs/common';
import { bigintToSafeNumber } from './money.convert';
import { PrismaService } from './prisma.service';
import { Category } from './transaction.types';

export interface StoredBudget {
  category: Category;
  monthlyLimit: number;
}

export abstract class BudgetStore {
  abstract findByUser(userId: string): Promise<StoredBudget[]>;
  /** Tạo mới hoặc cập nhật hạn mức của 1 category. */
  abstract upsert(userId: string, budget: StoredBudget): Promise<StoredBudget>;
  /** Trả về false nếu không có ngân sách để xóa. */
  abstract remove(userId: string, category: Category): Promise<boolean>;
}

@Injectable()
export class PrismaBudgetStore extends BudgetStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByUser(userId: string): Promise<StoredBudget[]> {
    const rows = await this.prisma.budget.findMany({
      where: { userId },
      select: { category: true, monthlyLimit: true },
      orderBy: { category: 'asc' },
    });
    return rows.map((r) => ({ category: r.category, monthlyLimit: bigintToSafeNumber(r.monthlyLimit) }));
  }

  async upsert(userId: string, { category, monthlyLimit }: StoredBudget): Promise<StoredBudget> {
    const limit = BigInt(monthlyLimit);
    await this.prisma.budget.upsert({
      where: { userId_category: { userId, category } },
      create: { userId, category, monthlyLimit: limit },
      update: { monthlyLimit: limit },
    });
    return { category, monthlyLimit };
  }

  async remove(userId: string, category: Category): Promise<boolean> {
    const { count } = await this.prisma.budget.deleteMany({ where: { userId, category } });
    return count > 0;
  }
}
