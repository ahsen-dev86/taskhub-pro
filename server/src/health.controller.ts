import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';
import { Public } from './common/decorators/public.decorator';

/**
 * Used by the host (Render) to know the API is up. Reports 503 when the
 * database connection is down, so the host doesn't route traffic to it.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Public()
  @SkipThrottle()
  @Get()
  check() {
    // Mongoose readyState: 1 = connected
    if (this.connection.readyState !== 1) {
      throw new ServiceUnavailableException('Database not connected');
    }
    return { status: 'ok' };
  }
}
