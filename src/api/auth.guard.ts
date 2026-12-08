import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../logic/auth.service';

/** Phần tối thiểu của Express Request mà guard cần. */
export interface AuthedRequest {
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string | undefined>;
  /** userId lấy từ token, guard gắn vào sau khi kiểm tra. */
  authUserId?: string;
}

/**
 * Bắt buộc header `Authorization: Bearer <token>`.
 * Route có `:userId` thì userId đó phải trùng với người đang đăng nhập.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    const match = typeof header === 'string' ? /^Bearer\s+(\S+)$/i.exec(header) : null;
    const userId = match ? this.auth.verify(match[1]) : null;
    if (!userId) throw new UnauthorizedException('Bạn cần đăng nhập (hoặc phiên đã hết hạn)');
    if (req.params.userId !== undefined && req.params.userId !== userId) {
      throw new ForbiddenException('Không có quyền xem dữ liệu của người dùng khác');
    }
    req.authUserId = userId;
    return true;
  }
}
