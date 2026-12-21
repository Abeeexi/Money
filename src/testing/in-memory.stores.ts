// Bộ lưu trữ giả trong bộ nhớ, chỉ dùng cho test (không build vào dist).
import { randomUUID } from 'node:crypto';
import { BudgetStore, StoredBudget } from '../data/budget.store';
import { TransactionPatch, TransactionRecord, TransactionStore } from '../data/transaction.store';
import { Category, NormalizedTransaction } from '../data/transaction.types';
import { EmailTakenError, NewUser, ProfilePatch, StoredUser, UserCredentials, UserStore } from '../data/user.store';

export class InMemoryUserStore extends UserStore {
  users = new Map<string, StoredUser>();
  passwordHashes = new Map<string, string>();

  async create(user: NewUser, passwordHash?: string): Promise<StoredUser> {
    if ([...this.users.values()].some((u) => u.email === user.email)) {
      throw new EmailTakenError(`Email đã được dùng: ${user.email}`);
    }
    const stored = { ...user, id: randomUUID() };
    this.users.set(stored.id, stored);
    if (passwordHash) this.passwordHashes.set(stored.id, passwordHash);
    return stored;
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    const user = [...this.users.values()].find((u) => u.email === email);
    return user ? { id: user.id, passwordHash: this.passwordHashes.get(user.id) ?? null } : null;
  }

  async findById(id: string): Promise<StoredUser | null> {
    return this.users.get(id) ?? null;
  }

  async exists(id: string): Promise<boolean> {
    return this.users.has(id);
  }

  async updateProfile(id: string, patch: ProfilePatch): Promise<StoredUser | null> {
    const user = this.users.get(id);
    if (!user) return null;
    const { name, ...profile } = patch;
    const updated: StoredUser = {
      ...user,
      name: name !== undefined ? name : user.name,
      profile: {
        ...user.profile,
        ...Object.fromEntries(Object.entries(profile).filter(([, v]) => v !== undefined)),
      },
    };
    this.users.set(id, updated);
    return updated;
  }
}

/** Test có thể push thẳng vào `rows` không kèm id; id được gán khi cần. */
type MemRow = NormalizedTransaction & { id?: string };

export class InMemoryTransactionStore extends TransactionStore {
  rows: MemRow[] = [];

  private withId(r: MemRow): MemRow & { id: string } {
    r.id ??= randomUUID();
    return r as MemRow & { id: string };
  }

  private toRecord(r: MemRow): TransactionRecord {
    const { id, amount, direction, category, description, occurredAt, source } = this.withId(r);
    return { id, amount, direction, category, description, occurredAt, source };
  }

  /** Mô phỏng skipDuplicates theo unique (user, source, externalId). */
  async saveMany(rows: NormalizedTransaction[]): Promise<number> {
    let count = 0;
    for (const r of rows) {
      const dup =
        r.externalId !== null &&
        this.rows.some((x) => x.userId === r.userId && x.source === r.source && x.externalId === r.externalId);
      if (!dup) {
        this.rows.push(this.withId({ ...r }));
        count++;
      }
    }
    return count;
  }

  async create(row: NormalizedTransaction): Promise<TransactionRecord> {
    const r = this.withId({ ...row });
    this.rows.push(r);
    return this.toRecord(r);
  }

  async findByUserInRange(userId: string, start: Date, end: Date): Promise<TransactionRecord[]> {
    return this.rows
      .filter((r) => r.userId === userId && r.occurredAt >= start && r.occurredAt < end)
      .map((r) => this.toRecord(r))
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  }

  async update(userId: string, id: string, patch: TransactionPatch): Promise<TransactionRecord | null> {
    const r = this.rows.find((x) => x.userId === userId && x.id === id);
    if (!r) return null;
    Object.assign(r, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
    return this.toRecord(r);
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const i = this.rows.findIndex((x) => x.userId === userId && x.id === id);
    if (i === -1) return false;
    this.rows.splice(i, 1);
    return true;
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
