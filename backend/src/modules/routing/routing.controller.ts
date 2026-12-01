import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '../../common/public.decorator';
import { RouteRequestDto } from './route.dto';
import { RoutingService } from './routing.service';

@Controller('routing')
export class RoutingController {
  constructor(private readonly service: RoutingService) {}

  /** Xem lộ trình tới quán (Guest dùng được). TODO: giới hạn tần suất theo IP khi lên production. */
  @Public()
  @Post('route')
  @HttpCode(200)
  route(@Body() body: RouteRequestDto) {
    return this.service.route(body);
  }
}
