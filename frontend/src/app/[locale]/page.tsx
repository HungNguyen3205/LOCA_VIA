import type { PlaceSummary } from '@locavia/shared';
import { MapScreen } from '@/components/map/MapScreen';

async function dishSamples(): Promise<PlaceSummary[]> {
  const { default: places } = await import('../../../../data/seed/places.json');
  return places.filter(place => place.verified_at).map(place => ({
    id: `preview-${place.dish_type}-${place.lng}-${place.lat}`,
    name: place.name, nameEn: place.name_en, address: place.address, district: place.district,
    location: { lng: place.lng, lat: place.lat }, dishType: place.dish_type, iconKey: place.icon_key,
    signatureDish: place.signature_dish, priceMinVnd: place.price_min_vnd, priceMaxVnd: place.price_max_vnd,
    openingHours: place.opening_hours, verifiedAt: place.verified_at,
  }));
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ theme?: string; preview?: string }> }) {
  const { theme, preview } = await searchParams;
  const comic = theme !== 'classic';
  const samples = comic && (!preview || preview === 'mi-quang') ? await dishSamples() : [];
  return <MapScreen key={theme + '/' + preview} comic={comic} samples={samples} previewDish={preview === 'mi-quang'} />;
}
