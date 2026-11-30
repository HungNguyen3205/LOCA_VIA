import { Injectable } from '@nestjs/common';
import type { PlaceSearchQuery, PlaceSummary } from '@locavia/shared';

/** Gọi API places-service theo hợp đồng PlaceSearchQuery đã thống nhất */
@Injectable()
export class PlacesClient {
  private readonly baseUrl = process.env.PLACES_SERVICE_URL ?? 'http://localhost:4002';

  async search(query: PlaceSearchQuery): Promise<PlaceSummary[]> {
    const res = await fetch(`${this.baseUrl}/search`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(query),
    });
    if (!res.ok) throw new Error(`places-service error ${res.status}`);
    return (await res.json()) as PlaceSummary[];
  }
}
