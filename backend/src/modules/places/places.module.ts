import { Module } from '@nestjs/common';
import { CollectorModule } from '../collector/collector.module';
import { PlacesController } from './places.controller';
import { PlacesService } from './places.service';

/** Quán, menu, chi tiết, tìm/lọc/sắp xếp; admin thêm/sửa/ẩn quán (FR-03..05, FR-18) */
@Module({
  imports: [CollectorModule],
  controllers: [PlacesController],
  providers: [PlacesService],
  exports: [PlacesService],
})
export class PlacesModule {}
