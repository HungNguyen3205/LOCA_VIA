import { Controller, Get } from '@nestjs/common';
import { CheckinsService } from './checkins.service';

@Controller('checkins')
export class CheckinsController {
  constructor(private readonly service: CheckinsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }
}
