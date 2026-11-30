import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { PlacesModule } from './modules/places/places.module';
import { MenuItemsModule } from './modules/menu-items/menu-items.module';
import { SearchModule } from './modules/search/search.module';
import { SubmissionsModule } from './modules/submissions/submissions.module';
import { ImportsModule } from './modules/imports/imports.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PlacesModule, MenuItemsModule, SearchModule, SubmissionsModule, ImportsModule],
  controllers: [HealthController],
})
export class AppModule {}
