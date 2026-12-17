import { Module } from '@nestjs/common';
import { CollectorModule } from '../collector/collector.module';
import { SubmissionsController } from './submissions.controller';
import { SubmissionsService } from './submissions.service';

/** Người dùng đề xuất quán, admin duyệt (FR-07) */
@Module({
  imports: [CollectorModule],
  controllers: [SubmissionsController],
  providers: [SubmissionsService],
  exports: [SubmissionsService],
})
export class SubmissionsModule {}
