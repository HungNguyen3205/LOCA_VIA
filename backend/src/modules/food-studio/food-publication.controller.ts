import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Role } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { FoodRevisionDto } from './food-verification.dto';
import { FoodPublicationService } from './food-publication.service';

@Controller('admin/data-studio/publication')
@Roles(Role.Admin)
export class FoodPublicationController {
  constructor(private readonly service: FoodPublicationService) {}

  @Get() @Header('Cache-Control','no-store')
  list() { return this.service.list(); }

  @Get(':id') @Header('Cache-Control','no-store')
  detail(@Param('id', ParseUUIDPipe) id: string) { return this.service.detail(id); }

  @Post(':id/publish') @Header('Cache-Control','no-store')
  publish(@Param('id', ParseUUIDPipe) id: string, @Body() body: FoodRevisionDto, @CurrentUser() user: RequestUser) {
    return this.service.decide(id, 'publish', body, user.id);
  }

  @Post(':id/withdraw') @Header('Cache-Control','no-store')
  withdraw(@Param('id', ParseUUIDPipe) id: string, @Body() body: FoodRevisionDto, @CurrentUser() user: RequestUser) {
    return this.service.decide(id, 'withdraw', body, user.id);
  }
}
