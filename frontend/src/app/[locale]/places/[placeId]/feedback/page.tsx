import { FeedbackScreen } from '@/components/feedback/FeedbackScreen';

export default async function FeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ placeId: string }>;
  searchParams: Promise<{ checkin?: string }>;
}) {
  const [{ placeId }, { checkin }] = await Promise.all([params, searchParams]);
  return <FeedbackScreen placeId={decodeURIComponent(placeId)} checkInId={checkin || undefined} />;
}
