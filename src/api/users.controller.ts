import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { StoredUser } from '../data/user.store';
import { UserService } from '../logic/user.service';
import { AuthGuard } from './auth.guard';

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
}
