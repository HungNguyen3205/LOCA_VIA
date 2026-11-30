import { Module } from '@nestjs/common';
import { CheckinsController } from './checkins.controller';
import { CheckinsService } from './checkins.service';

/** Check-in GPS 50 m bằng PostGIS ST_DWithin, lịch sử check-in (FR-09, FR-12) */
@Module({
  controllers: [CheckinsController],
  providers: [CheckinsService],
  exports: [CheckinsService],
})
export class CheckinsModule {}
