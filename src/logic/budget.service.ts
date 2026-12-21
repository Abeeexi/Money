import { Injectable } from '@nestjs/common';
import { BudgetStore, StoredBudget } from '../data/budget.store';
import { normalizeCategory } from '../data/normalize-category';
import { Category } from '../data/transaction.types';
import { isValidLimit } from './money.util';

/** Không cho đặt ngân sách cho thu nhập hoặc nhóm chưa phân loại. */
const NON_BUDGETABLE: Category[] = ['SALARY', 'SAVING', 'UNCATEGORIZED'];

export class BudgetValidationError extends Error {}

@Injectable()
export class BudgetService {
  constructor(private readonly store: BudgetStore) {}

  list(userId: string): Promise<StoredBudget[]> {
    return this.store.findByUser(userId);
  }

  /** `category` nhận cả mã enum ("FOOD") lẫn nhãn tiếng Việt ("Ăn uống"). */
  async set(userId: string, category: string, monthlyLimit: unknown): Promise<StoredBudget> {
    const cat = this.toBudgetCategory(category);
    if (!isValidLimit(monthlyLimit)) {
      throw new BudgetValidationError('Hạn mức phải là số nguyên dương (đồng)');
    }
    return this.store.upsert(userId, { category: cat, monthlyLimit });
  }

  remove(userId: string, category: string): Promise<boolean> {
    return this.store.remove(userId, this.toBudgetCategory(category));
  }

  private toBudgetCategory(raw: string): Category {
    const cat = normalizeCategory(raw);
    if (NON_BUDGETABLE.includes(cat)) {
      throw new BudgetValidationError(`Không thể đặt ngân sách cho category: "${raw}"`);
    }
    return cat;
  }
}
