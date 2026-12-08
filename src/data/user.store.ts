import { Injectable } from '@nestjs/common';
import { bigintToSafeNumber } from './money.convert';
import { PrismaService } from './prisma.service';

export const PERSONAS = ['OFFICE_WORKER', 'STUDENT', 'SAVER'] as const;
export type Persona = (typeof PERSONAS)[number];

export interface FinancialProfileData {
  persona: Persona;
  /** Đồng, có thể null nếu user chưa khai. */
  monthlyIncome: number | null;
  monthlySavingGoal: number | null;
}

export interface NewUser {
  email: string;
  name: string | null;
  profile: FinancialProfileData;
}

export interface StoredUser extends NewUser {
  id: string;
}

/** Email đã có người dùng. */
export class EmailTakenError extends Error {}

/** Thông tin đăng nhập — chỉ lớp auth dùng, không bao giờ trả ra API. */
export interface UserCredentials {
  id: string;
  /** Null với user tạo trước khi có đăng nhập. */
  passwordHash: string | null;
}

export abstract class UserStore {
  /** Ném EmailTakenError nếu email đã tồn tại. */
  abstract create(user: NewUser, passwordHash?: string): Promise<StoredUser>;
  /** `email` đã chuẩn hóa (trim + chữ thường). */
  abstract findCredentialsByEmail(email: string): Promise<UserCredentials | null>;
  abstract findById(id: string): Promise<StoredUser | null>;
  abstract exists(id: string): Promise<boolean>;
}

const toBigIntOrNull = (n: number | null) => (n === null ? null : BigInt(n));
const toNumberOrNull = (n: bigint | null) => (n === null ? null : bigintToSafeNumber(n));

@Injectable()
export class PrismaUserStore extends UserStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create({ email, name, profile }: NewUser, passwordHash?: string): Promise<StoredUser> {
    try {
      const row = await this.prisma.user.create({
        data: {
          email,
          name,
          passwordHash: passwordHash ?? null,
          profile: {
            create: {
              persona: profile.persona,
              monthlyIncome: toBigIntOrNull(profile.monthlyIncome),
              monthlySavingGoal: toBigIntOrNull(profile.monthlySavingGoal),
            },
          },
        },
        select: { id: true },
      });
      return { id: row.id, email, name, profile };
    } catch (e) {
      // P2002 = vi phạm unique constraint (ở đây là email)
      if ((e as { code?: string }).code === 'P2002') throw new EmailTakenError(`Email đã được dùng: ${email}`);
      throw e;
    }
  }

  async findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    return this.prisma.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
  }

  async findById(id: string): Promise<StoredUser | null> {
    const row = await this.prisma.user.findUnique({ where: { id }, include: { profile: true } });
    if (!row || !row.profile) return null;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      profile: {
        persona: row.profile.persona,
        monthlyIncome: toNumberOrNull(row.profile.monthlyIncome),
        monthlySavingGoal: toNumberOrNull(row.profile.monthlySavingGoal),
      },
    };
  }

  async exists(id: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { id } })) > 0;
  }
}
