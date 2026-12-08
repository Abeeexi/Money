import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AiService, MonthlyInsight } from '../ai/ai.service';
import { Persona } from '../data/user.store';
import { MonthKey } from '../logic/logic.types';
import { monthKeyOf } from '../logic/month.util';
import { UserService } from '../logic/user.service';
import { renderChat } from '../presentation/chat.template';
import { renderDashboard } from '../presentation/dashboard.template';
import { DashboardCard, PresentationInput } from '../presentation/presentation.types';
import { AuthGuard } from './auth.guard';

interface PresentedBase {
  month: MonthKey;
  persona: Persona;
  generatedBy: string;
}

@Controller('users/:userId/insights')
@UseGuards(AuthGuard)
export class InsightsController {
  constructor(
    private readonly ai: AiService,
    private readonly users: UserService,
  ) {}

  /** GET /api/users/:userId/insights/monthly?month=YYYY-MM  — dữ liệu thô (bỏ trống = tháng hiện tại, giờ VN) */
  @Get('monthly')
  monthly(@Param('userId') userId: string, @Query('month') month?: string): Promise<MonthlyInsight> {
    return this.ai.generateMonthlyInsights(userId, month || monthKeyOf(new Date()));
  }

  /** GET /api/users/:userId/insights/monthly/chat — tin nhắn ngắn cho kênh chat */
  @Get('monthly/chat')
  async chat(@Param('userId') userId: string, @Query('month') month?: string): Promise<PresentedBase & { text: string }> {
    const input = await this.presentationInput(userId, month);
    return { ...this.base(input), text: renderChat(input) };
  }

  /** GET /api/users/:userId/insights/monthly/dashboard — danh sách thẻ cho dashboard */
  @Get('monthly/dashboard')
  async dashboard(
    @Param('userId') userId: string,
    @Query('month') month?: string,
  ): Promise<PresentedBase & { cards: DashboardCard[] }> {
    const input = await this.presentationInput(userId, month);
    return { ...this.base(input), cards: renderDashboard(input) };
  }

  private async presentationInput(userId: string, month?: string): Promise<PresentationInput> {
    const user = await this.users.get(userId);
    const insight = await this.ai.generateMonthlyInsights(userId, month || monthKeyOf(new Date()));
    return {
      insight,
      name: user.name,
      monthlyIncome: user.profile.monthlyIncome,
      monthlySavingGoal: user.profile.monthlySavingGoal,
    };
  }

  private base({ insight }: PresentationInput): PresentedBase {
    return { month: insight.month, persona: insight.persona, generatedBy: insight.generatedBy };
  }
}
