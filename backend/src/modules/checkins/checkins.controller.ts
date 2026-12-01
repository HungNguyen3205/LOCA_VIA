import { Body, Controller, Get, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { CheckInDto } from './checkins.dto';
import { CheckinsService } from './checkins.service';

/** Cần đăng nhập (không có @Public) */
@Controller('checkins')
export class CheckinsController {
  constructor(private readonly service: CheckinsService) {}

  /** 201 = server xác nhận hợp lệ; 422 = { ok:false, reason: TOO_FAR | LOW_ACCURACY | PLACE_NOT_FOUND } */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: CheckInDto) {
    return this.service.create(user.id, dto);
  }

  @Get('me')
  history(@CurrentUser() user: RequestUser) {
    return this.service.history(user.id);
  }
}
