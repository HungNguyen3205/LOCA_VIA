import { PlaceDetailScreen } from '@/components/place/PlaceDetailScreen';

export default async function PlaceDetailPage({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  return <PlaceDetailScreen placeId={decodeURIComponent(placeId)} />;
}
