import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { StoredUser } from '../data/user.store';
import { UserService } from '../logic/user.service';
import { AuthGuard } from './auth.guard';
import { requireObject } from './request.util';

// Tạo user mới: dùng POST /api/auth/register (kèm mật khẩu).
@Controller('users')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly users: UserService) {}

  /** GET /api/users/:userId */
  @Get(':userId')
  get(@Param('userId') userId: string): Promise<StoredUser> {
    return this.users.get(userId);
  }

  /** PATCH /api/users/:userId/profile  { name?, persona?, monthlyIncome?, monthlySavingGoal? } — null để xóa */
  @Patch(':userId/profile')
  updateProfile(@Param('userId') userId: string, @Body() body: unknown): Promise<StoredUser> {
    return this.users.updateProfile(userId, requireObject(body));
  }
}
