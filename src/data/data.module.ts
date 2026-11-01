import { Module } from '@nestjs/common';
import { BudgetStore, PrismaBudgetStore } from './budget.store';
import { PrismaService } from './prisma.service';
import { PrismaTransactionStore, TransactionStore } from './transaction.store';
import { TransactionIngestService } from './transaction-ingest.service';
import { PrismaUserStore, UserStore } from './user.store';

@Module({
  providers: [
    PrismaService,
    { provide: TransactionStore, useClass: PrismaTransactionStore },
    { provide: BudgetStore, useClass: PrismaBudgetStore },
    { provide: UserStore, useClass: PrismaUserStore },
    TransactionIngestService,
  ],
  exports: [PrismaService, TransactionStore, BudgetStore, UserStore, TransactionIngestService],
})
export class DataModule {}
