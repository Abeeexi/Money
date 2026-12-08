import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Put, UseGuards } from '@nestjs/common';
import { StoredBudget } from '../data/budget.store';
import { BudgetService } from '../logic/budget.service';
import { UserService } from '../logic/user.service';
import { requireObject } from './request.util';
import { AuthGuard } from './auth.guard';

@Controller('users/:userId/budgets')
@UseGuards(AuthGuard)
export class BudgetsController {
  constructor(
    private readonly users: UserService,
    private readonly budgets: BudgetService,
  ) {}

  /** GET /api/users/:userId/budgets */
  @Get()
  async list(@Param('userId') userId: string): Promise<{ budgets: StoredBudget[] }> {
    await this.users.ensureExists(userId);
    return { budgets: await this.budgets.list(userId) };
  }

  /** PUT /api/users/:userId/budgets/:category  { monthlyLimit }  — tạo mới hoặc cập nhật */
  @Put(':category')
  async set(
    @Param('userId') userId: string,
    @Param('category') category: string,
    @Body() body: unknown,
  ): Promise<StoredBudget> {
    await this.users.ensureExists(userId);
    return this.budgets.set(userId, category, requireObject(body).monthlyLimit);
  }

  /** DELETE /api/users/:userId/budgets/:category */
  @Delete(':category')
  @HttpCode(204)
  async remove(@Param('userId') userId: string, @Param('category') category: string): Promise<void> {
    await this.users.ensureExists(userId);
    if (!(await this.budgets.remove(userId, category))) {
      throw new NotFoundException(`Chưa có ngân sách cho category: ${category}`);
    }
  }
}
