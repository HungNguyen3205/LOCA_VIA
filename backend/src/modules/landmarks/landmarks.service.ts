import { BadRequestException, Injectable } from '@nestjs/common';
import { Db } from '../../database/db.service';

export interface LandmarkModel3D {
  url: string;
  lat: number;
  lng: number;
  rotationDeg: number;
  altitude: number;
  minZoom: number;
}

export interface LandmarkDto {
  id: string;
  vi: string;
  en: string;
  lat: number;
  lng: number;
  image: string | null;
  emoji: string;
  size: number;
  model3d: LandmarkModel3D | null;
}

/** Khung nhìn lớn nhất được hỏi (≈ cả miền Trung) – bản đồ chỉ hỏi khi đã phóng gần */
const MAX_BBOX_DEG = 6;
const MAX_RESULTS = 200;

@Injectable()
export class LandmarksService {
  constructor(private readonly db: Db) {}

  /** Cột mốc đang bật trong khung nhìn `minLng,minLat,maxLng,maxLat` */
  async inBbox(bbox: string): Promise<LandmarkDto[]> {
    const parts = bbox.split(',').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) throw new BadRequestException('INVALID_BBOX');
    const [minLng, minLat, maxLng, maxLat] = parts;
    if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90 || minLng >= maxLng || minLat >= maxLat) {
      throw new BadRequestException('INVALID_BBOX');
    }
    if (maxLng - minLng > MAX_BBOX_DEG || maxLat - minLat > MAX_BBOX_DEG) throw new BadRequestException('BBOX_TOO_LARGE');

    const rows = await this.db.query<{
      id: string; name_vi: string; name_en: string; lat: number; lng: number; image_url: string | null; emoji: string;
      icon_size: number; model_url: string | null; model_lat: number | null; model_lng: number | null;
      model_rotation_deg: number; model_altitude: number; model_min_zoom: number;
    }>(
      `SELECT id, name_vi, name_en, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng, image_url, emoji, icon_size,
              model_url, ST_Y(model_location::geometry) AS model_lat, ST_X(model_location::geometry) AS model_lng,
              model_rotation_deg, model_altitude, model_min_zoom
         FROM landmarks
        WHERE is_active AND location && ST_MakeEnvelope($1, $2, $3, $4, 4326)::geography
        ORDER BY id
        LIMIT ${MAX_RESULTS}`,
      [minLng, minLat, maxLng, maxLat],
    );
    return rows.map((r) => ({
      id: r.id,
      vi: r.name_vi,
      en: r.name_en,
      lat: r.lat,
      lng: r.lng,
      image: r.image_url,
      emoji: r.emoji,
      size: r.icon_size,
      model3d:
        r.model_url && r.model_lat != null && r.model_lng != null
          ? { url: r.model_url, lat: r.model_lat, lng: r.model_lng, rotationDeg: r.model_rotation_deg, altitude: r.model_altitude, minZoom: r.model_min_zoom }
          : null,
    }));
  }
}
