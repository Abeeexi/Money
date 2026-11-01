import { Category } from '../data/transaction.types';
import { ClassificationItem, ClassificationResult, InsightResult } from './ai.types';
import { CLASSIFIABLE, INSIGHT_LIMITS } from './prompts';

// Output của model là dữ liệu KHÔNG tin cậy: kiểm tra kỹ kiểu, độ dài, giá trị hợp lệ.

export class AiOutputError extends Error {}

/** Lấy JSON từ output; chấp nhận trường hợp model bọc trong ```json ... ```. */
export function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const text = (fenced ? fenced[1] : raw).trim();
  try {
    return JSON.parse(text);
  } catch {
    throw new AiOutputError('Output AI không phải JSON hợp lệ');
  }
}

function cleanLine(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const s = value.replace(/\s+/g, ' ').trim();
  if (s === '') return null;
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function cleanList(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) throw new AiOutputError(`"${field}" phải là mảng`);
  const list = value
    .map((v) => cleanLine(v, INSIGHT_LIMITS.item))
    .filter((v): v is string => v !== null)
    .slice(0, INSIGHT_LIMITS.maxItems);
  if (list.length === 0) throw new AiOutputError(`"${field}" không có nội dung`);
  return list;
}

export function parseInsightResponse(raw: string): InsightResult {
  const data = extractJson(raw);
  if (typeof data !== 'object' || data === null) throw new AiOutputError('Output AI phải là object');
  const obj = data as Record<string, unknown>;

  const headline = cleanLine(obj.headline, INSIGHT_LIMITS.headline);
  if (!headline) throw new AiOutputError('Thiếu "headline"');

  return {
    headline,
    insights: cleanList(obj.insights, 'insights'),
    recommendations: cleanList(obj.recommendations, 'recommendations'),
  };
}

/**
 * Chỉ giữ kết quả hợp lệ: ref có thật, category nằm trong danh sách cho phép,
 * và hợp lý với chiều tiền (khoản CHI không thể là SALARY). Phần còn lại bỏ qua.
 */
export function parseClassificationResponse(
  raw: string,
  items: ClassificationItem[],
): ClassificationResult[] {
  const data = extractJson(raw);
  const results = (data as { results?: unknown })?.results;
  if (!Array.isArray(results)) throw new AiOutputError('Thiếu mảng "results"');

  const byRef = new Map(items.map((i) => [i.ref, i]));
  const seen = new Set<number>();
  const valid: ClassificationResult[] = [];

  for (const r of results) {
    const { ref, category } = (r ?? {}) as { ref?: unknown; category?: unknown };
    if (typeof ref !== 'number' || seen.has(ref)) continue;
    const item = byRef.get(ref);
    if (!item || typeof category !== 'string') continue;
    if (!(CLASSIFIABLE as readonly string[]).includes(category)) continue;
    if (item.direction === 'EXPENSE' && category === 'SALARY') continue;
    seen.add(ref);
    valid.push({ ref, category: category as Category });
  }
  return valid;
}
