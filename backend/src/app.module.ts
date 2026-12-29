import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthGuard } from './common/auth.guard';
import { RolesGuard } from './common/roles.guard';
import { AppThrottlerGuard } from './common/throttler.guard';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { PlacesModule } from './modules/places/places.module';
import { SubmissionsModule } from './modules/submissions/submissions.module';
import { ImportsModule } from './modules/imports/imports.module';
import { CollectorModule } from './modules/collector/collector.module';
import { ExtractionModule } from './modules/extraction/extraction.module';
import { FoodStudioModule } from './modules/food-studio/food-studio.module';
import { IntakeModule } from './modules/intake/intake.module';
import { CheckinsModule } from './modules/checkins/checkins.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { MediaModule } from './modules/media/media.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { ReportsModule } from './modules/reports/reports.module';
import { GuidesModule } from './modules/guides/guides.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { RoutingModule } from './modules/routing/routing.module';
import { LandmarksModule } from './modules/landmarks/landmarks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Mặc định 120 lần / phút / người; route nhạy cảm (đăng nhập, check-in, chỉ đường) đặt @Throttle riêng
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    AuthModule,
    UsersModule,
    PlacesModule,
    SubmissionsModule,
    ImportsModule,
    CollectorModule,
    ExtractionModule,
    FoodStudioModule,
    IntakeModule,
    CheckinsModule,
    FeedbackModule,
    MediaModule,
    ModerationModule,
    ReportsModule,
    GuidesModule,
    AssistantModule,
    AnalyticsModule,
    RoutingModule,
    LandmarksModule,
  ],
  controllers: [HealthController],
  // Thứ tự: xác thực (gắn req.user) → giới hạn tần suất (theo user/IP) → phân quyền
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
