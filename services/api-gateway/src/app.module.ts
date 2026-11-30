import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { ProxyModule } from './modules/proxy/proxy.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), ProxyModule, AdminModule, AnalyticsModule],
  controllers: [HealthController],
})
export class AppModule {}
