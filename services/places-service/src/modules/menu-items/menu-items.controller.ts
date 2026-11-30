import { Controller, Get } from '@nestjs/common';
import { MenuItemsService } from './menu-items.service';

@Controller('menu-items')
export class MenuItemsController {
  constructor(private readonly service: MenuItemsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }
}
