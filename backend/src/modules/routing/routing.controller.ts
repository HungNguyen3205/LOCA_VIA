import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/public.decorator';
import { RouteRequestDto } from './route.dto';
import { RoutingService } from './routing.service';

@Controller('routing')
export class RoutingController {
  constructor(private readonly service: RoutingService) {}

  /**
   * Xem lộ trình tới quán (Guest dùng được). Giới hạn 20 lần / phút / người (IP hoặc tài khoản) –
   * dẫn đường tự tính lại đường tối đa 1 lần / 12 s nên dư cho 1 người, chặn gọi dồn.
   */
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('route')
  @HttpCode(200)
  route(@Body() body: RouteRequestDto) {
    return this.service.route(body);
  }
}
