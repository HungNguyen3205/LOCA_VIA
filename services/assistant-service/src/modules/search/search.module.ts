import { Module } from '@nestjs/common';
import { PlacesClient } from '../../clients/places.client';
import { ModelProvider } from '../../providers/model.provider';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  controllers: [SearchController],
  providers: [SearchService, PlacesClient, ModelProvider],
  exports: [SearchService, PlacesClient, ModelProvider],
})
export class SearchModule {}
