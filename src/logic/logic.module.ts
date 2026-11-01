import { Module } from '@nestjs/common';
import { DataModule } from '../data/data.module';
import { BudgetService } from './budget.service';
import { MonthlyReportService } from './monthly-report.service';

@Module({
  imports: [DataModule],
  providers: [BudgetService, MonthlyReportService],
  exports: [BudgetService, MonthlyReportService],
})
export class LogicModule {}
