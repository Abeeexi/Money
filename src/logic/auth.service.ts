import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { StoredUser, UserStore } from '../data/user.store';
import { signToken, verifyToken } from './auth-token';
import { hashPassword, passwordProblem, verifyPassword } from './password';
import { CreateUserInput, UserService, UserValidationError } from './user.service';

/** Email hoặc mật khẩu sai (không nói rõ cái nào, để không lộ email nào đã đăng ký). */
export class InvalidCredentialsError extends Error {}

const THIRTY_DAYS = 30 * 24 * 60 * 60;
const MIN_SECRET_LENGTH = 32;

export class AuthOptions {
  constructor(
    readonly secret: string,
    readonly tokenTtlSeconds = THIRTY_DAYS,
  ) {}
}

/**
 * Đọc AUTH_SECRET từ môi trường.
 * - Production: bắt buộc, tối thiểu 32 ký tự — thiếu thì dừng khởi động.
 * - Dev: thiếu thì tạo ngẫu nhiên (phải đăng nhập lại mỗi lần restart server).
 */
export function authOptionsFromEnv(env: NodeJS.ProcessEnv): AuthOptions {
  const secret = env.AUTH_SECRET?.trim() ?? '';
  if (secret.length >= MIN_SECRET_LENGTH) return new AuthOptions(secret);
  if (env.NODE_ENV === 'production') {
    throw new Error(`AUTH_SECRET phải có ít nhất ${MIN_SECRET_LENGTH} ký tự khi chạy production`);
  }
  console.warn('AUTH_SECRET chưa đặt (hoặc quá ngắn): dùng khóa tạm, restart server sẽ phải đăng nhập lại.');
  return new AuthOptions(randomBytes(32).toString('hex'));
}

export interface RegisterInput extends CreateUserInput {
  password?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface AuthResult {
  token: string;
  user: StoredUser;
}

// Dùng khi email không tồn tại, để thời gian phản hồi giống như sai mật khẩu.
const DUMMY_HASH = hashPassword('khong-dung-mat-khau-nay');

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserService,
    private readonly store: UserStore,
    private readonly options: AuthOptions,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const problem = passwordProblem(input.password);
    if (problem) throw new UserValidationError(problem);
    const user = await this.users.create(input, await hashPassword(input.password as string));
    return { token: this.issue(user.id), user };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const creds = email ? await this.store.findCredentialsByEmail(email) : null;
    const ok = await verifyPassword(password, creds?.passwordHash ?? (await DUMMY_HASH));
    if (!creds || !creds.passwordHash || !ok) throw new InvalidCredentialsError('Email hoặc mật khẩu không đúng');
    return { token: this.issue(creds.id), user: await this.users.get(creds.id) };
  }

  /** userId nếu token hợp lệ và còn hạn; ngược lại null. */
  verify(token: string): string | null {
    return verifyToken(token, this.options.secret, Math.floor(Date.now() / 1000))?.sub ?? null;
  }

  private issue(userId: string): string {
    const exp = Math.floor(Date.now() / 1000) + this.options.tokenTtlSeconds;
    return signToken({ sub: userId, exp }, this.options.secret);
  }
}
