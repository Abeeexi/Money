import { Module } from '@nestjs/common';
import { ApiModule } from './api/api.module';

// Các module ai/, presentation/ sẽ được thêm ở các feature sau.
@Module({
  imports: [ApiModule],
})
export class AppModule {}
