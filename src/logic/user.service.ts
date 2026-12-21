import { Injectable } from '@nestjs/common';
import { foldVietnamese } from '../data/text.util';
import { Persona, PERSONAS, ProfilePatch, StoredUser, UserStore } from '../data/user.store';

export class UserValidationError extends Error {}
export class UserNotFoundError extends Error {}

const PERSONA_ALIASES: Record<string, Persona> = {
  'cong so': 'OFFICE_WORKER', 'dan cong so': 'OFFICE_WORKER', 'nhan vien van phong': 'OFFICE_WORKER',
  'sinh vien': 'STUDENT', 'hoc sinh': 'STUDENT',
  'tiet kiem': 'SAVER', 'nguoi tiet kiem': 'SAVER',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CreateUserInput {
  email?: unknown;
  name?: unknown;
  persona?: unknown;
  monthlyIncome?: unknown;
  monthlySavingGoal?: unknown;
}

export function normalizePersona(raw: unknown): Persona | null {
  if (typeof raw !== 'string') return null;
  const key = foldVietnamese(raw);
  const upper = key.toUpperCase().replace(/ /g, '_');
  if ((PERSONAS as readonly string[]).includes(upper)) return upper as Persona;
  return PERSONA_ALIASES[key] ?? null;
}

/** Số tiền tùy chọn: bỏ trống -> null, có thì phải là số nguyên >= 0 (đồng). */
function optionalMoney(value: unknown, field: string, errors: string[]): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    errors.push(`${field} phải là số nguyên không âm (đồng)`);
    return null;
  }
  return value;
}

@Injectable()
export class UserService {
  constructor(private readonly store: UserStore) {}

  /** `passwordHash` do AuthService truyền vào khi đăng ký. */
  async create(input: CreateUserInput, passwordHash?: string): Promise<StoredUser> {
    const errors: string[] = [];

    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (!EMAIL.test(email)) errors.push('email không hợp lệ');

    let name: string | null = null;
    if (input.name !== undefined && input.name !== null) {
      if (typeof input.name !== 'string') errors.push('name phải là chuỗi');
      else name = input.name.trim().slice(0, 100) || null;
    }

    const persona = normalizePersona(input.persona);
    if (!persona) errors.push(`persona phải là một trong: ${PERSONAS.join(', ')}`);

    const monthlyIncome = optionalMoney(input.monthlyIncome, 'monthlyIncome', errors);
    const monthlySavingGoal = optionalMoney(input.monthlySavingGoal, 'monthlySavingGoal', errors);

    if (errors.length > 0 || !persona) throw new UserValidationError(errors.join('; '));
    return this.store.create({ email, name, profile: { persona, monthlyIncome, monthlySavingGoal } }, passwordHash);
  }

  async get(userId: string): Promise<StoredUser> {
    const user = UUID.test(userId) ? await this.store.findById(userId) : null;
    if (!user) throw new UserNotFoundError(`Không tìm thấy user: ${userId}`);
    return user;
  }

  /**
   * Sửa hồ sơ. Chỉ sửa trường được gửi lên; gửi null cho thu nhập / mục tiêu / tên để xóa.
   * { name?, persona?, monthlyIncome?, monthlySavingGoal? }
   */
  async updateProfile(userId: string, input: Record<string, unknown>): Promise<StoredUser> {
    const errors: string[] = [];
    const patch: ProfilePatch = {};

    if ('name' in input) {
      if (input.name === null) patch.name = null;
      else if (typeof input.name !== 'string') errors.push('name phải là chuỗi');
      else patch.name = input.name.trim().slice(0, 100) || null;
    }
    if ('persona' in input) {
      const persona = normalizePersona(input.persona);
      if (!persona) errors.push(`persona phải là một trong: ${PERSONAS.join(', ')}`);
      else patch.persona = persona;
    }
    for (const field of ['monthlyIncome', 'monthlySavingGoal'] as const) {
      if (field in input) patch[field] = optionalMoney(input[field], field, errors);
    }

    if (errors.length > 0) throw new UserValidationError(errors.join('; '));
    if (Object.keys(patch).length === 0) {
      throw new UserValidationError('Không có gì để sửa: gửi name, persona, monthlyIncome hoặc monthlySavingGoal');
    }
    const user = UUID.test(userId) ? await this.store.updateProfile(userId, patch) : null;
    if (!user) throw new UserNotFoundError(`Không tìm thấy user: ${userId}`);
    return user;
  }

  /** Dùng trước mọi thao tác theo user, để trả 404 rõ ràng thay vì lỗi khóa ngoại từ DB. */
  async ensureExists(userId: string): Promise<void> {
    if (!UUID.test(userId) || !(await this.store.exists(userId))) {
      throw new UserNotFoundError(`Không tìm thấy user: ${userId}`);
    }
  }
}
