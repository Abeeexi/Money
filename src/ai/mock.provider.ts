import { Injectable } from '@nestjs/common';
import { AiProvider } from './ai.provider';
import { AiPrompt, ClassificationItem, InsightContext } from './ai.types';
import { generateRuleInsights } from './rule-insights';

/**
 * Provider giả, không gọi mạng. Trả về JSON giống model thật để đi qua đúng đường
 * parse + validate như khi dùng model thật.
 * - insight: sinh bằng rule theo persona (có số liệu thật của user).
 * - classify: không đoán (trả null) — việc này cần model thật.
 */
@Injectable()
export class MockAiProvider extends AiProvider {
  readonly name = 'mock';

  async complete(prompt: AiPrompt): Promise<string> {
    if (prompt.task === 'insight') {
      return JSON.stringify(generateRuleInsights(prompt.input as InsightContext));
    }
    const items = prompt.input as ClassificationItem[];
    return JSON.stringify({ results: items.map((i) => ({ ref: i.ref, category: null })) });
  }
}
