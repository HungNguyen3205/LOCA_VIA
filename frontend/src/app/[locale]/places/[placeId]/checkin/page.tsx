import { CheckinScreen } from '@/components/checkin/CheckinScreen';

export default async function CheckInPage({ params }: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await params;
  return <CheckinScreen placeId={decodeURIComponent(placeId)} />;
}
