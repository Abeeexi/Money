import { Module } from '@nestjs/common';
import { LogicModule } from '../logic/logic.module';
import { AiProvider } from './ai.provider';
import { AiOptions, AiService } from './ai.service';
import { MockAiProvider } from './mock.provider';

/** Chọn provider theo biến môi trường AI_PROVIDER. Giá trị lạ -> dừng khởi động với lỗi rõ ràng. */
export function createAiProvider(name: string | undefined): AiProvider {
  const key = (name ?? 'mock').trim().toLowerCase() || 'mock';
  switch (key) {
    case 'mock':
      return new MockAiProvider();
    default:
      throw new Error(`AI_PROVIDER="${name}" chưa được hỗ trợ. Hiện có: mock`);
  }
}

@Module({
  imports: [LogicModule],
  providers: [
    { provide: AiProvider, useFactory: () => createAiProvider(process.env.AI_PROVIDER) },
    AiOptions,
    AiService,
  ],
  exports: [AiService],
})
export class AiModule {}
