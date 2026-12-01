import { Controller, Get } from '@nestjs/common';
import { Role } from '@locavia/shared';
import { Roles } from '../../common/roles.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Roles(Role.Admin)
  @Get()
  findAll() {
    return this.service.findAll();
  }
}
