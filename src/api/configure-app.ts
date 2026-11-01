import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DomainErrorFilter } from './domain-error.filter';

/** Thư mục chứa trang dashboard (public/ ở gốc dự án — nơi chạy npm run dev). */
export const PUBLIC_DIR = join(process.cwd(), 'public');

/** Cấu hình dùng chung cho main.ts và integration test, để test chạy đúng như thật. */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new DomainErrorFilter());
  // Đủ cho 1 lô tối đa 1000 giao dịch
  app.useBodyParser('json', { limit: '1mb' });
  // Trang dashboard: http://localhost:3000/  (API vẫn nằm dưới /api)
  app.useStaticAssets(PUBLIC_DIR);
  return app;
}
