import { Module } from '@nestjs/common';
import { CollectorModule } from '../collector/collector.module';
import { ImportsModule } from '../imports/imports.module';
import { PlacesModule } from '../places/places.module';
import { SubmissionsModule } from '../submissions/submissions.module';
import { ExtractionController } from './extraction.controller';
import { ChatExtractionProvider } from './extraction.provider';
import { FoodExtractionService } from './extraction.service';

@Module({
  imports: [CollectorModule, ImportsModule, PlacesModule, SubmissionsModule],
  controllers: [ExtractionController],
  providers: [FoodExtractionService, ChatExtractionProvider],
  exports: [FoodExtractionService],
})
export class ExtractionModule {}
