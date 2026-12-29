import { BadRequestException, Controller, Get, Header, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../common/public.decorator';
import { PlaceQueryDto } from './places.dto';
import { PlacesService } from './places.service';

/** Công khai các quán đủ điều kiện xuất bản. */
@Controller('places')
export class PlacesController {
  constructor(private readonly service: PlacesService) {}

  /** Danh sách + tìm kiếm: GET /api/places?q=mi quang&dish=&price=&lat=&lng=&sort=distance */
  @Public()
  @Get() @Header('Cache-Control','no-store')
  list(@Query() q: PlaceQueryDto) {
    if (q.radiusKm != null && (q.lat == null || q.lng == null)) throw new BadRequestException('NEAR_REQUIRED_FOR_RADIUS');
    if (q.minPriceVnd != null && q.maxPriceVnd != null && q.minPriceVnd > q.maxPriceVnd) throw new BadRequestException('INVALID_PRICE_RANGE');
    return this.service.search({
      q: q.q,
      dish: q.dish,
      mealCategory: q.mealCategory,
      price: q.price,
      minPriceVnd: q.minPriceVnd,
      maxPriceVnd: q.maxPriceVnd,
      district: q.district,
      characteristic: q.characteristic,
      near: q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : undefined,
      sort: q.sort,
      radiusKm: q.radiusKm,
      limit: q.limit,
      offset: q.offset,
    });
  }

  @Public()
  @Get('dish-icons')
  @Header('Cache-Control', 'no-store')
  listDishIcons() {
    return this.service.listDishIcons();
  }

  @Public()
  @Get('dish-icons/file/:filename')
  getDishIconFile(@Param('filename') filename: string, @Res() res: Response) {
    const fullPath = this.service.dishIconFilePath(filename);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(fullPath);
  }

  @Public()
  @Get(':id') @Header('Cache-Control','no-store')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
