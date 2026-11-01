import { BadRequestException } from '@nestjs/common';

/** Body phải là object JSON (không phải mảng, null hay chuỗi). */
export function requireObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new BadRequestException('Body phải là một object JSON');
  }
  return body as Record<string, unknown>;
}
