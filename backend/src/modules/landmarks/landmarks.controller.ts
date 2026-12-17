import { Controller, Get, Header, Query } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { Public } from '../../common/public.decorator';
import { LandmarksService } from './landmarks.service';

class LandmarkQueryDto {
  /** minLng,minLat,maxLng,maxLat */
  @IsString()
  @MaxLength(120)
  bbox!: string;
}

@Controller('landmarks')
export class LandmarksController {
  constructor(private readonly service: LandmarksService) {}

  /** GET /api/landmarks?bbox=minLng,minLat,maxLng,maxLat – cột mốc trong khung nhìn (công khai, cache 5 phút) */
  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=300')
  list(@Query() q: LandmarkQueryDto) {
    return this.service.inBbox(q.bbox);
  }
}
