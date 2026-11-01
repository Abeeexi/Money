import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { PrismaTransactionStore, TransactionStore } from './transaction.store';
import { TransactionIngestService } from './transaction-ingest.service';

@Module({
  providers: [
    PrismaService,
    { provide: TransactionStore, useClass: PrismaTransactionStore },
    TransactionIngestService,
  ],
  exports: [PrismaService, TransactionIngestService],
})
export class DataModule {}
