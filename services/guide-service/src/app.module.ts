import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { ApplicationsModule } from './modules/applications/applications.module';
import { GuideProfilesModule } from './modules/guide-profiles/guide-profiles.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), ApplicationsModule, GuideProfilesModule],
  controllers: [HealthController],
})
export class AppModule {}
