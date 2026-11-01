import { Module } from '@nestjs/common';
import { DataModule } from './data/data.module';
import { LogicModule } from './logic/logic.module';

// Các module ai/, api/, presentation/ sẽ được thêm ở các feature sau.
@Module({
  imports: [DataModule, LogicModule],
})
export class AppModule {}
