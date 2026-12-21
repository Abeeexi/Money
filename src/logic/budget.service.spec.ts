import { BudgetStore, StoredBudget } from '../data/budget.store';
import { Category } from '../data/transaction.types';
import { BudgetService, BudgetValidationError } from './budget.service';

class InMemoryBudgetStore extends BudgetStore {
  data = new Map<string, StoredBudget>();

  async findByUser(userId: string): Promise<StoredBudget[]> {
    return [...this.data.entries()].filter(([k]) => k.startsWith(`${userId}:`)).map(([, v]) => v);
  }

  async upsert(userId: string, b: StoredBudget): Promise<StoredBudget> {
    this.data.set(`${userId}:${b.category}`, b);
    return b;
  }

  async remove(userId: string, category: Category): Promise<boolean> {
    return this.data.delete(`${userId}:${category}`);
  }
}

describe('BudgetService', () => {
  const USER = 'u1';
  let store: InMemoryBudgetStore;
  let service: BudgetService;

  beforeEach(() => {
    store = new InMemoryBudgetStore();
    service = new BudgetService(store);
  });

  it('đặt ngân sách bằng mã enum hoặc nhãn tiếng Việt', async () => {
    await service.set(USER, 'FOOD', 3_000_000);
    await service.set(USER, 'Di chuyển', 1_000_000);
    expect(await service.list(USER)).toEqual([
      { category: 'FOOD', monthlyLimit: 3_000_000 },
      { category: 'TRANSPORT', monthlyLimit: 1_000_000 },
    ]);
  });

  it('đặt lại cùng category thì cập nhật, không tạo bản mới', async () => {
    await service.set(USER, 'FOOD', 3_000_000);
    await service.set(USER, 'Ăn uống', 2_500_000);
    expect(await service.list(USER)).toEqual([{ category: 'FOOD', monthlyLimit: 2_500_000 }]);
  });

  it.each([[0], [-100_000], [1_500.5], ['3000000'], [null], [Number.MAX_SAFE_INTEGER + 2]])(
    'từ chối hạn mức %p',
    async (limit) => {
      await expect(service.set(USER, 'FOOD', limit)).rejects.toThrow(BudgetValidationError);
    },
  );

  it.each([['Lương'], ['SALARY'], ['Để dành'], ['SAVING'], ['nhãn lạ'], ['']])('từ chối category %p', async (cat) => {
    await expect(service.set(USER, cat, 1_000_000)).rejects.toThrow(BudgetValidationError);
  });

  it('xóa ngân sách', async () => {
    await service.set(USER, 'FOOD', 3_000_000);
    expect(await service.remove(USER, 'Ăn uống')).toBe(true);
    expect(await service.remove(USER, 'FOOD')).toBe(false);
    expect(await service.list(USER)).toEqual([]);
  });
});
