import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { DataModule } from '../data/data.module';
import { LogicModule } from '../logic/logic.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { BudgetsController } from './budgets.controller';
import { HealthController } from './health.controller';
import { InsightsController } from './insights.controller';
import { ReportsController } from './reports.controller';
import { TransactionsController } from './transactions.controller';
import { UsersController } from './users.controller';

export const API_CONTROLLERS = [
  HealthController,
  AuthController,
  UsersController,
  TransactionsController,
  BudgetsController,
  ReportsController,
  InsightsController,
];

@Module({
  imports: [DataModule, LogicModule, AiModule],
  controllers: API_CONTROLLERS,
  providers: [AuthGuard],
})
export class ApiModule {}
