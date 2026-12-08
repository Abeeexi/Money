import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { StoredUser } from '../data/user.store';
import { AuthResult, AuthService, LoginInput, RegisterInput } from '../logic/auth.service';
import { UserService } from '../logic/user.service';
import type { AuthedRequest } from './auth.guard';
import { AuthGuard } from './auth.guard';
import { requireObject } from './request.util';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UserService,
  ) {}

  /** POST /api/auth/register  { email, password, name?, persona, monthlyIncome?, monthlySavingGoal? } */
  @Post('register')
  register(@Body() body: unknown): Promise<AuthResult> {
    return this.auth.register(requireObject(body) as RegisterInput);
  }

  /** POST /api/auth/login  { email, password } */
  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown): Promise<AuthResult> {
    return this.auth.login(requireObject(body) as LoginInput);
  }

  /** GET /api/auth/me — người đang đăng nhập */
  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() req: AuthedRequest): Promise<StoredUser> {
    return this.users.get(req.authUserId as string);
  }
}
