import { randomBytes, scrypt, ScryptOptions, timingSafeEqual } from 'node:crypto';

// Băm mật khẩu bằng scrypt (có sẵn trong Node, không cần thư viện ngoài).
// Định dạng lưu: "scrypt$<salt base64>$<hash base64>".

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS: ScryptOptions = { N: 16384, r: 8, p: 1 };

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 200;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** Trả về lý do không hợp lệ, hoặc null nếu mật khẩu dùng được. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== 'string') return 'password là bắt buộc';
  if (password.length < MIN_PASSWORD_LENGTH) return `password phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự`;
  if (password.length > MAX_PASSWORD_LENGTH) return `password tối đa ${MAX_PASSWORD_LENGTH} ký tự`;
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

/** So khớp hằng thời gian. Chuỗi lưu sai định dạng -> false (không ném lỗi). */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, keyB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  if (expected.length !== KEY_LENGTH) return false;
  const actual = await derive(password, Buffer.from(saltB64, 'base64'));
  return timingSafeEqual(actual, expected);
}
