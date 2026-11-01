import type { NestExpressApplication } from '@nestjs/platform-express';
import { DomainErrorFilter } from './domain-error.filter';

/** Cấu hình dùng chung cho main.ts và integration test, để test chạy đúng như thật. */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new DomainErrorFilter());
  // Đủ cho 1 lô tối đa 1000 giao dịch
  app.useBodyParser('json', { limit: '1mb' });
  return app;
}
