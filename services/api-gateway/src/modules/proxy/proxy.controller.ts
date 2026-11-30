import { Controller, Get } from '@nestjs/common';
import { ProxyService } from './proxy.service';

@Controller('proxy')
export class ProxyController {
  constructor(private readonly service: ProxyService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }
}
