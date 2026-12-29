import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Role } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { CreateFoodCaseDto, FoodLinkDto, FoodPlaceMatchDto, FoodReviewDto, FoodVerificationDto } from './food-verification.dto';
import { FoodVerificationService } from './food-verification.service';

@Controller('admin/data-studio/verification')
@Roles(Role.Admin)
export class FoodVerificationController {
  constructor(private readonly service: FoodVerificationService) {}

  @Get() @Header('Cache-Control','no-store')
  list() { return this.service.list(); }

  @Post() @Header('Cache-Control','no-store')
  create(@Body() body: CreateFoodCaseDto, @CurrentUser() user: RequestUser) { return this.service.create(body.sourceId, user.id); }

  @Get(':id') @Header('Cache-Control','no-store')
  detail(@Param('id',ParseUUIDPipe) id: string) { return this.service.detail(id); }

  @Post(':id/sources') @Header('Cache-Control','no-store')
  link(@Param('id',ParseUUIDPipe) id: string, @Body() body: FoodLinkDto, @CurrentUser() user: RequestUser) { return this.service.link(id, user.id, body); }

  @Post(':id/fields') @Header('Cache-Control','no-store')
  verify(@Param('id',ParseUUIDPipe) id: string, @Body() body: FoodVerificationDto, @CurrentUser() user: RequestUser) { return this.service.verify(id, user.id, body); }

  @Post(':id/place-match') @Header('Cache-Control','no-store')
  placeMatch(@Param('id',ParseUUIDPipe) id: string, @Body() body: FoodPlaceMatchDto, @CurrentUser() user: RequestUser) { return this.service.placeMatch(id, user.id, body); }

  @Post(':id/decision') @Header('Cache-Control','no-store')
  review(@Param('id',ParseUUIDPipe) id: string, @Body() body: FoodReviewDto, @CurrentUser() user: RequestUser) { return this.service.review(id, user.id, body); }
}
