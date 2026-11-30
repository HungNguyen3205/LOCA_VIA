import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import type { PlaceSearchQuery } from '@locavia/shared';
import { Public } from '../../common/public.decorator';
import { PlacesService } from './places.service';

@Controller('places')
export class PlacesController {
  constructor(private readonly service: PlacesService) {}

  @Public()
  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Public()
  @Post('search')
  search(@Body() query: PlaceSearchQuery) {
    return this.service.search(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
