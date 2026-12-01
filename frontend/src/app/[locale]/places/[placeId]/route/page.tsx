import { RouteScreen } from '@/components/route/RouteScreen';

export default async function RoutePage({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  return <RouteScreen placeId={decodeURIComponent(placeId)} />;
}
