import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { SearchModule } from './modules/search/search.module';
import { RecommendationsModule } from './modules/recommendations/recommendations.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), SearchModule, RecommendationsModule],
  controllers: [HealthController],
})
export class AppModule {}
