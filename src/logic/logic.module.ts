import { Module } from '@nestjs/common';
import { DataModule } from '../data/data.module';
import { BudgetService } from './budget.service';
import { MonthlyReportService } from './monthly-report.service';
import { UserService } from './user.service';

@Module({
  imports: [DataModule],
  providers: [BudgetService, MonthlyReportService, UserService],
  exports: [BudgetService, MonthlyReportService, UserService],
})
export class LogicModule {}
