import { AiPrompt } from './ai.types';

/**
 * Cổng tới model AI. Mỗi provider (mock, Claude, OpenAI...) chỉ cần trả về văn bản thô;
 * AiService lo phần dựng prompt, kiểm tra output và fallback.
 */
export abstract class AiProvider {
  abstract readonly name: string;
  /** Trả về văn bản thô của model (kỳ vọng là JSON). Được phép throw khi lỗi mạng/timeout. */
  abstract complete(prompt: AiPrompt): Promise<string>;
}

export class AiProviderError extends Error {}
