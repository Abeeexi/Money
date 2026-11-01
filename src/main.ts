import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './api/configure-app';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule));
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`Finance assistant đang chạy ở http://localhost:${port}/api`);
  console.log(`Dashboard: http://localhost:${port}/`);
}

void bootstrap();
