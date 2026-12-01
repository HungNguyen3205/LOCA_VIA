import { Module } from '@nestjs/common';
import { CheckinsModule } from '../checkins/checkins.module';
import { PlacesModule } from '../places/places.module';
import { FeedbackController } from './feedback.controller';
import { FeedbackService } from './feedback.service';

/** Feedback sau check-in hợp lệ: text + 1-5 sao (FR-10..12). Ảnh/video: chưa làm trong Alpha */
@Module({
  imports: [CheckinsModule, PlacesModule],
  controllers: [FeedbackController],
  providers: [FeedbackService],
  exports: [FeedbackService],
})
export class FeedbackModule {}
