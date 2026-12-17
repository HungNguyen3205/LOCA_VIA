'use client';

import { useRouter } from '@/i18n/routing';
import { useAssistantChat } from '@/components/assistant/AssistantChatWidget';
import LocaviaChat, {
  type LocaviaPlace,
} from '@/components/assistant/LocaviaChat';


export default function AssistantPage() {
  const router = useRouter();
  const { focusPlaceOnMap } = useAssistantChat();

  const handleSelectPlace = (place: LocaviaPlace) => {
    focusPlaceOnMap(place);
    router.push('/');
  };

  return (
    <div className="mx-auto flex h-dvh w-full max-w-2xl flex-col p-3 pb-24">
      <LocaviaChat
        onSelectPlace={handleSelectPlace}
        className="flex-1"
      />
    </div>
  );
}
