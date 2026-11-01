import { Module } from '@nestjs/common';
import { DataModule } from './data/data.module';

// Các module logic/, ai/, api/, presentation/ sẽ được thêm ở các feature sau.
@Module({
  imports: [DataModule],
})
export class AppModule {}
