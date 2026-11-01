// Bộ lưu trữ giả trong bộ nhớ, chỉ dùng cho test (không build vào dist).
import { randomUUID } from 'node:crypto';
import { BudgetStore, StoredBudget } from '../data/budget.store';
import { StoredTransaction, TransactionStore } from '../data/transaction.store';
import { Category, NormalizedTransaction } from '../data/transaction.types';
import { EmailTakenError, NewUser, StoredUser, UserStore } from '../data/user.store';

export class InMemoryUserStore extends UserStore {
  users = new Map<string, StoredUser>();

  async create(user: NewUser): Promise<StoredUser> {
    if ([...this.users.values()].some((u) => u.email === user.email)) {
      throw new EmailTakenError(`Email đã được dùng: ${user.email}`);
    }
    const stored = { ...user, id: randomUUID() };
    this.users.set(stored.id, stored);
    return stored;
  }

  async findById(id: string): Promise<StoredUser | null> {
    return this.users.get(id) ?? null;
  }

  async exists(id: string): Promise<boolean> {
    return this.users.has(id);
  }
}

export class InMemoryTransactionStore extends TransactionStore {
  rows: NormalizedTransaction[] = [];

  /** Mô phỏng skipDuplicates theo unique (user, source, externalId). */
  async saveMany(rows: NormalizedTransaction[]): Promise<number> {
    let count = 0;
    for (const r of rows) {
      const dup =
        r.externalId !== null &&
        this.rows.some((x) => x.userId === r.userId && x.source === r.source && x.externalId === r.externalId);
      if (!dup) {
        this.rows.push(r);
        count++;
      }
    }
    return count;
  }

  async findByUserInRange(userId: string, start: Date, end: Date): Promise<StoredTransaction[]> {
    return this.rows.filter((r) => r.userId === userId && r.occurredAt >= start && r.occurredAt < end);
  }
}

export class InMemoryBudgetStore extends BudgetStore {
  data = new Map<string, StoredBudget>();

  async findByUser(userId: string): Promise<StoredBudget[]> {
    return [...this.data.entries()]
      .filter(([k]) => k.startsWith(`${userId}:`))
      .map(([, v]) => v)
      .sort((a, b) => a.category.localeCompare(b.category));
  }

  async upsert(userId: string, b: StoredBudget): Promise<StoredBudget> {
    this.data.set(`${userId}:${b.category}`, b);
    return b;
  }

  async remove(userId: string, category: Category): Promise<boolean> {
    return this.data.delete(`${userId}:${category}`);
  }
}
