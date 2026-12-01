import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../../common/public.decorator';
import { PlaceQueryDto } from './places.dto';
import { PlacesService } from './places.service';

/** API công khai: chỉ quán APPROVED (quán demo chỉ khi dev) */
@Controller('places')
export class PlacesController {
  constructor(private readonly service: PlacesService) {}

  /** Danh sách + tìm kiếm: GET /api/places?q=mi quang&dish=&price=&lat=&lng=&sort=distance */
  @Public()
  @Get()
  list(@Query() q: PlaceQueryDto) {
    return this.service.search({
      q: q.q,
      dish: q.dish,
      price: q.price,
      near: q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : undefined,
      sort: q.sort,
      limit: q.limit,
    });
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
