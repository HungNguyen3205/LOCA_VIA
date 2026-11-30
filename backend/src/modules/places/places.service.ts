import { Injectable, NotFoundException } from '@nestjs/common';
import type { PlaceDetail, PlaceSearchQuery, PlaceSummary } from '@locavia/shared';

/** Nguồn sự thật về giá, giờ mở cửa, tọa độ và trạng thái quán. Chỉ trả quán APPROVED cho public. */
@Injectable()
export class PlacesService {
  findAll(): PlaceSummary[] {
    // TODO: SELECT ... FROM food_places WHERE status = 'APPROVED'
    return [];
  }

  async search(query: PlaceSearchQuery): Promise<PlaceSummary[]> {
    // TODO: lọc theo q/dish/district/giá/openNow; sort distance dùng ST_Distance khi có query.near
    void query;
    return [];
  }

  findOne(id: string): PlaceDetail {
    throw new NotFoundException(`Place ${id} not found`);
  }
}
