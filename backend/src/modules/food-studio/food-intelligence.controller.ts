import { Controller, Get, Header } from '@nestjs/common';
import { Role } from '@locavia/shared';
import { Roles } from '../../common/roles.decorator';
import { FoodIntelligenceService } from './food-intelligence.service';

@Controller('admin/data-studio/intelligence')
@Roles(Role.Admin)
export class FoodIntelligenceController {
  constructor(private readonly service: FoodIntelligenceService) {}

  @Get() @Header('Cache-Control','no-store')
  overview() { return this.service.overview(); }
}
