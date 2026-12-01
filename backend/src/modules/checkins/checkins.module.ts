import { Module } from '@nestjs/common';
import { PlacesModule } from '../places/places.module';
import { CheckinsController } from './checkins.controller';
import { CheckinsService } from './checkins.service';

/** Check-in GPS 50 m bằng PostGIS ST_DWithin, lịch sử check-in (FR-09, FR-12) */
@Module({
  imports: [PlacesModule],
  controllers: [CheckinsController],
  providers: [CheckinsService],
  exports: [CheckinsService],
})
export class CheckinsModule {}
