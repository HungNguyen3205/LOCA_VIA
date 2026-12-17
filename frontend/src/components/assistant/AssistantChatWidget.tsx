'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/routing';
import LocaviaChat, {
  createWelcomeMessage,
  type ChatMessage,
  type LocaviaPlace,
} from './LocaviaChat';

interface AssistantChatContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  focusedPlace: LocaviaPlace | null;
  focusPlaceOnMap: (place: LocaviaPlace) => void;
  clearFocusedPlace: () => void;
}

const AssistantChatContext = createContext<AssistantChatContextValue | null>(null);

const AI_CHAT_URL =
  process.env.NEXT_PUBLIC_AI_API_URL ?? 'http://127.0.0.1:8000/chat';

export function AssistantChatProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations('assistantChat');
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [focusedPlace, setFocusedPlace] = useState<LocaviaPlace | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(t('welcome')),
  ]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
  const focusPlaceOnMap = useCallback((place: LocaviaPlace) => {
    setFocusedPlace(place);
    setIsOpen(false);
  }, []);
  const clearFocusedPlace = useCallback(() => setFocusedPlace(null), []);

  const prevPathnameRef = useRef(pathname);

  // Tự đóng khung chat nổi khi người dùng chuyển từ bản đồ sang trang khác
  useEffect(() => {
    if (prevPathnameRef.current === '/' && pathname !== '/') {
      setIsOpen(false);
    }
    prevPathnameRef.current = pathname;
  }, [pathname]);

  // Nhấn Escape để đóng nhanh khung chat
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <AssistantChatContext.Provider
      value={{ isOpen, open, close, toggle, focusedPlace, focusPlaceOnMap, clearFocusedPlace }}
    >
      {children}
      <AssistantChatWidget
        isOpen={isOpen && pathname === '/'}
        onClose={close}
        onSelectPlace={focusPlaceOnMap}
        messages={messages}
        onMessagesChange={setMessages}
      />
    </AssistantChatContext.Provider>
  );
}

export function useAssistantChat() {
  const ctx = useContext(AssistantChatContext);
  if (!ctx) {
    throw new Error('useAssistantChat must be used inside AssistantChatProvider');
  }
  return ctx;
}

function AssistantChatWidget({
  isOpen,
  onClose,
  onSelectPlace,
  messages,
  onMessagesChange,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelectPlace: (place: LocaviaPlace) => void;
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          aria-label="Locavia AI Chat"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.94 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className="fixed inset-x-3 bottom-[calc(88px+env(safe-area-inset-bottom))] z-50 h-[min(520px,calc(100dvh-188px))] origin-bottom-right min-[460px]:left-auto min-[460px]:right-4 min-[460px]:w-[376px]"
        >
          <LocaviaChat
            apiUrl={AI_CHAT_URL}
            onSelectPlace={onSelectPlace}
            onClose={onClose}
            compact
            messages={messages}
            onMessagesChange={onMessagesChange}
          />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
