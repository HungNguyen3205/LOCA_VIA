import { Module } from '@nestjs/common';
import { PlacesModule } from '../places/places.module';
import { FoodIntelligenceController } from './food-intelligence.controller';
import { FoodIntelligenceService } from './food-intelligence.service';
import { ExtractionModule } from '../extraction/extraction.module';
import { FoodAutomationController } from './food-automation.controller';
import { FoodAutomationService } from './food-automation.service';
import { FoodRecheckService } from './food-recheck.service';
import { CollectorModule } from '../collector/collector.module';
import { FoodPublicationController } from './food-publication.controller';
import { FoodPublicationService } from './food-publication.service';
import { FoodVerificationController } from './food-verification.controller';
import { FoodVerificationService } from './food-verification.service';

@Module({
  imports: [CollectorModule, ExtractionModule, PlacesModule],
  controllers: [FoodVerificationController, FoodPublicationController, FoodAutomationController, FoodIntelligenceController],
  providers: [FoodVerificationService, FoodPublicationService, FoodAutomationService, FoodRecheckService, FoodIntelligenceService],
})
export class FoodStudioModule {}
