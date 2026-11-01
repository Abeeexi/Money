import { Module } from '@nestjs/common';
import { BudgetStore, PrismaBudgetStore } from './budget.store';
import { PrismaService } from './prisma.service';
import { PrismaTransactionStore, TransactionStore } from './transaction.store';
import { TransactionIngestService } from './transaction-ingest.service';

@Module({
  providers: [
    PrismaService,
    { provide: TransactionStore, useClass: PrismaTransactionStore },
    { provide: BudgetStore, useClass: PrismaBudgetStore },
    TransactionIngestService,
  ],
  exports: [PrismaService, TransactionStore, BudgetStore, TransactionIngestService],
})
export class DataModule {}
