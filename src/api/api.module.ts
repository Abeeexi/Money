import { Module } from '@nestjs/common';
import { DataModule } from '../data/data.module';
import { LogicModule } from '../logic/logic.module';
import { BudgetsController } from './budgets.controller';
import { HealthController } from './health.controller';
import { ReportsController } from './reports.controller';
import { TransactionsController } from './transactions.controller';
import { UsersController } from './users.controller';

export const API_CONTROLLERS = [
  HealthController,
  UsersController,
  TransactionsController,
  BudgetsController,
  ReportsController,
];

@Module({
  imports: [DataModule, LogicModule],
  controllers: API_CONTROLLERS,
})
export class ApiModule {}
