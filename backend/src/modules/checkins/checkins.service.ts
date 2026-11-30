import { Injectable } from '@nestjs/common';

@Injectable()
export class CheckinsService {
  // TODO: Check-in GPS 50 m bằng PostGIS ST_DWithin, lịch sử check-in (FR-09, FR-12)
  findAll(): unknown[] {
    return [];
  }
}
