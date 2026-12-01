import { Module } from '@nestjs/common';
import { RoutingController } from './routing.controller';
import { RoutingService } from './routing.service';

/** Xem lộ trình tới quán: khoảng cách, thời gian, đường đi theo xe máy / ô tô / đi bộ */
@Module({
  controllers: [RoutingController],
  providers: [RoutingService],
  exports: [RoutingService],
})
export class RoutingModule {}
