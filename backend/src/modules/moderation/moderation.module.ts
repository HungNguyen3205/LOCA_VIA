import { Module } from '@nestjs/common';
import { FeedbackModule } from '../feedback/feedback.module';
import { PlacesModule } from '../places/places.module';
import { ModerationController } from './moderation.controller';

/** Kiểm duyệt feedback + trạng thái quán (FR-11, FR-20). Media/báo cáo vi phạm: chưa làm trong Alpha */
@Module({
  imports: [FeedbackModule, PlacesModule],
  controllers: [ModerationController],
})
export class ModerationModule {}
