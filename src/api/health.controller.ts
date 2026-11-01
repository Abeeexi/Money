import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  /** GET /api/health — kiểm tra server còn sống */
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
