import { createHmac, timingSafeEqual } from 'node:crypto';

// Token đăng nhập dạng "<payload>.<chữ ký>" (base64url), ký bằng HMAC-SHA256.
// Server không lưu phiên: chỉ cần AUTH_SECRET để kiểm tra.

export interface TokenPayload {
  /** userId */
  sub: string;
  /** Hết hạn, tính bằng giây Unix. */
  exp: number;
}

const sign = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest('base64url');

export function signToken(payload: TokenPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

/** Trả về payload nếu chữ ký đúng và còn hạn; ngược lại null. */
export function verifyToken(token: string, secret: string, nowSeconds: number): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  const expected = Buffer.from(sign(body, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const p = payload as Partial<TokenPayload>;
  if (typeof p.sub !== 'string' || typeof p.exp !== 'number' || p.exp <= nowSeconds) return null;
  return { sub: p.sub, exp: p.exp };
}
