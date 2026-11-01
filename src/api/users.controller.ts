import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { StoredUser } from '../data/user.store';
import { CreateUserInput, UserService } from '../logic/user.service';
import { requireObject } from './request.util';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UserService) {}

  /** POST /api/users  { email, name?, persona, monthlyIncome?, monthlySavingGoal? } */
  @Post()
  create(@Body() body: unknown): Promise<StoredUser> {
    return this.users.create(requireObject(body) as CreateUserInput);
  }

  /** GET /api/users/:userId */
  @Get(':userId')
  get(@Param('userId') userId: string): Promise<StoredUser> {
    return this.users.get(userId);
  }
}
