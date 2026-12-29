import { MapScreen } from '@/components/map/MapScreen';
import { mapSamples } from '@/components/map/map-menu';

async function dishSamples(showPending: boolean) {
  const { default: places } = await import('../../../../data/seed/places.json');
  return mapSamples(places, showPending);
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ theme?: string; preview?: string }> }) {
  const { theme, preview } = await searchParams;
  const comic = theme !== 'classic';
  const dev = process.env.NODE_ENV === 'development';
  const menuPreview = dev && comic && preview === 'menu';
  const samples = comic && (!preview || preview === 'mi-quang' || menuPreview)
    ? await dishSamples(dev && preview !== 'mi-quang') : [];
  return <MapScreen key={theme + '/' + preview} comic={comic} samples={samples}
    previewDish={preview === 'mi-quang'} menuPreview={menuPreview} />;
}
