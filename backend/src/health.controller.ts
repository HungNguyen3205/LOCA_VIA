import { Controller, Get } from '@nestjs/common';
import { Public } from './common/public.decorator';
import { Db } from './database/db.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: Db) {}

  @Public()
  @Get()
  async check() {
    return { service: 'locavia-backend', status: 'ok', database: (await this.db.ping()) ? 'ok' : 'unavailable' };
  }
}
