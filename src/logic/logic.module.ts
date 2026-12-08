import { Module } from '@nestjs/common';
import { DataModule } from '../data/data.module';
import { AuthOptions, authOptionsFromEnv, AuthService } from './auth.service';
import { BudgetService } from './budget.service';
import { MonthlyReportService } from './monthly-report.service';
import { TransactionService } from './transaction.service';
import { UserService } from './user.service';

@Module({
  imports: [DataModule],
  providers: [
    BudgetService,
    MonthlyReportService,
    UserService,
    TransactionService,
    AuthService,
    { provide: AuthOptions, useFactory: () => authOptionsFromEnv(process.env) },
  ],
  exports: [BudgetService, MonthlyReportService, UserService, TransactionService, AuthService],
})
export class LogicModule {}
