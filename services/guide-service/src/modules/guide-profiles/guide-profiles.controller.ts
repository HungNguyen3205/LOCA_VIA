import { Controller, Get } from '@nestjs/common';
import { GuideProfilesService } from './guide-profiles.service';

@Controller('guide-profiles')
export class GuideProfilesController {
  constructor(private readonly service: GuideProfilesService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }
}
