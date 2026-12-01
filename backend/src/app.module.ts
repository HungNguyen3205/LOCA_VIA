import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { RolesGuard } from './common/roles.guard';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { PlacesModule } from './modules/places/places.module';
import { SubmissionsModule } from './modules/submissions/submissions.module';
import { ImportsModule } from './modules/imports/imports.module';
import { CollectorModule } from './modules/collector/collector.module';
import { CheckinsModule } from './modules/checkins/checkins.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { MediaModule } from './modules/media/media.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { ReportsModule } from './modules/reports/reports.module';
import { GuidesModule } from './modules/guides/guides.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { RoutingModule } from './modules/routing/routing.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthModule,
    UsersModule,
    PlacesModule,
    SubmissionsModule,
    ImportsModule,
    CollectorModule,
    CheckinsModule,
    FeedbackModule,
    MediaModule,
    ModerationModule,
    ReportsModule,
    GuidesModule,
    AssistantModule,
    AnalyticsModule,
    RoutingModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}
