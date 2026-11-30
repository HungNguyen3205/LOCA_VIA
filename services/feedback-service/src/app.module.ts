import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { MediaModule } from './modules/media/media.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { ReportsModule } from './modules/reports/reports.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), FeedbackModule, MediaModule, ModerationModule, ReportsModule],
  controllers: [HealthController],
})
export class AppModule {}
