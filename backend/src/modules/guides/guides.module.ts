import { Module } from '@nestjs/common';
import { GuidesController } from './guides.controller';
import { GuidesService } from './guides.service';

/** Đăng ký Tour Guide, admin duyệt, tìm/xem hồ sơ (FR-15, FR-16, FR-21) */
@Module({
  controllers: [GuidesController],
  providers: [GuidesService],
  exports: [GuidesService],
})
export class GuidesModule {}
