import { Module } from '@nestjs/common';
import { LandmarksController } from './landmarks.controller';
import { LandmarksService } from './landmarks.service';

/** Cột mốc bản đồ (cầu, chùa, chợ…) kèm mô hình 3D – lưu trong bảng landmarks */
@Module({
  controllers: [LandmarksController],
  providers: [LandmarksService],
})
export class LandmarksModule {}
