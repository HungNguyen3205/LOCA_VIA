import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { CheckinsModule } from './modules/checkins/checkins.module';
import { HistoryModule } from './modules/history/history.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), CheckinsModule, HistoryModule],
  controllers: [HealthController],
})
export class AppModule {}
