import { Controller, Get, Param, Query } from '@nestjs/common';
import { AiService, MonthlyInsight } from '../ai/ai.service';
import { monthKeyOf } from '../logic/month.util';

@Controller('users/:userId/insights')
export class InsightsController {
  constructor(private readonly ai: AiService) {}

  /** GET /api/users/:userId/insights/monthly?month=YYYY-MM  (bỏ trống = tháng hiện tại, giờ VN) */
  @Get('monthly')
  monthly(@Param('userId') userId: string, @Query('month') month?: string): Promise<MonthlyInsight> {
    return this.ai.generateMonthlyInsights(userId, month || monthKeyOf(new Date()));
  }
}
