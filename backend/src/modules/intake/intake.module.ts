import { Module } from '@nestjs/common';
import { CollectorModule } from '../collector/collector.module';
import { ExtractionModule } from '../extraction/extraction.module';
import { IntakeAi } from './intake-ai';
import { IntakeController } from './intake.controller';
import { IntakeSearch } from './intake-search';
import { IntakeService } from './intake.service';
import { TikTokEmbedProvider } from './tiktok-provider';

@Module({
  imports: [CollectorModule, ExtractionModule],
  controllers: [IntakeController],
  providers: [IntakeAi, IntakeSearch, IntakeService, TikTokEmbedProvider],
})
export class IntakeModule {}
