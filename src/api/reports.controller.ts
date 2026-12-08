import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { monthKeyOf } from '../logic/month.util';
import { MonthlyReport, MonthlyReportService } from '../logic/monthly-report.service';
import { UserService } from '../logic/user.service';
import { AuthGuard } from './auth.guard';

@Controller('users/:userId/reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(
    private readonly users: UserService,
    private readonly reports: MonthlyReportService,
  ) {}

  /** GET /api/users/:userId/reports/monthly?month=YYYY-MM  (bỏ trống = tháng hiện tại, giờ VN) */
  @Get('monthly')
  async monthly(
    @Param('userId') userId: string,
    @Query('month') month?: string,
  ): Promise<MonthlyReport> {
    await this.users.ensureExists(userId);
    return this.reports.getReport(userId, month || monthKeyOf(new Date()));
  }
}
