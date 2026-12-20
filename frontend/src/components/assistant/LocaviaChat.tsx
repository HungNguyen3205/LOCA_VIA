'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, ChevronRight, ChevronUp, Clock, MapPin, RotateCcw, Sparkles, UtensilsCrossed, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { api, ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';

export interface LocaviaPlace {
  restaurant_id: string;
  restaurant: string;
  address: string;
  latitude: number;
  longitude: number;
  dish?: string;
  price?: string;
  hours: string;
  distance_km?: number;
}

export interface LocaviaItineraryStop {
  day: number;
  meal: 'sang' | 'trua' | 'chieu' | 'toi';
  time: string | null;
  place: LocaviaPlace | null;
}

export interface LocaviaChatResponse {
  status:
    | 'recommended'
    | 'planned'
    | 'needs_clarification'
    | 'no_match'
    | 'out_of_scope'
    | 'parsed';
  reply: string | null;
  place?: LocaviaPlace | null;
  places?: LocaviaPlace[];
  itinerary?: LocaviaItineraryStop[];
  needs_location?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  places?: LocaviaPlace[];
}

export interface LocaviaChatProps {
  minTypingMs?: number;
  onSelectPlace?: (place: LocaviaPlace) => void;
  onPlacesReceived?: (places: LocaviaPlace[]) => void;
  onClose?: () => void;
  compact?: boolean;
  messages?: ChatMessage[];
  onMessagesChange?: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  className?: string;
}

export function formatCurrentTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function createWelcomeMessage(welcomeText: string): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    role: 'assistant',
    content: welcomeText,
    timestamp: formatCurrentTime(),
  };
}

function extractPlacesFromResponse(data: LocaviaChatResponse): LocaviaPlace[] {
  const collected: LocaviaPlace[] = [];
  const seenIds = new Set<string>();

  const pushPlace = (p?: LocaviaPlace | null) => {
    if (!p || seenIds.has(p.restaurant_id)) return;
    seenIds.add(p.restaurant_id);
    collected.push(p);
  };

  pushPlace(data.place);
  data.places?.forEach((p) => pushPlace(p));
  data.itinerary?.forEach((stop) => pushPlace(stop.place));

  return collected;
}

const NEARBY_HINT_RE =
  /(?:quanh\s+(?:tôi|mình|đây|vị\s+trí)|gần\s+(?:tôi|mình|đây|nhất)|bán\s+kính|cách\s+(?:tôi|mình|đây)|\b(?:near\s+me|around\s+me|nearby)\b|\b\d+(?:[.,]\d+)?\s*(?:km|m|mét|cây)\b)/i;

function formatDistanceBadge(km: number): string {
  if (km < 1) {
    const meters = Math.max(10, Math.round((km * 1000) / 10) * 10);
    return `${meters} m`;
  }
  return `${km.toFixed(1)} km`;
}

/** Nếu phản hồi là danh sách quán (không phải lịch trình nhiều ngày), chỉ giữ dòng tiêu đề gọn để phần thẻ quán hiển thị sạch đẹp bên dưới. */
function getMessageBubbleText(msg: ChatMessage): string {
  if (msg.role === 'user' || !msg.places || msg.places.length === 0) return msg.content;
  const trimmed = msg.content.trim();
  if (/^lịch ăn uống/i.test(trimmed)) return msg.content;
  const firstLine = trimmed.split('\n')[0]?.trim() ?? '';
  if (/^(tìm thấy|gợi ý|danh sách)/i.test(firstLine)) {
    return firstLine;
  }
  if (msg.places.length === 1 && trimmed.includes('—')) {
    return 'Gợi ý quán phù hợp cho bạn:';
  }
  return msg.content;
}

const INITIAL_CARD_LIMIT = 4;

function PlaceCardsList({
  places,
  onSelectPlace,
}: {
  places: LocaviaPlace[];
  onSelectPlace: (place: LocaviaPlace) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? places : places.slice(0, INITIAL_CARD_LIMIT);
  const remaining = places.length - visible.length;

  return (
    <div className="mt-1.5 ml-7.5 w-[calc(100%-30px)] max-w-[310px] space-y-1.5">
      {visible.map((place, idx) => (
        <button
          key={place.restaurant_id}
          type="button"
          onClick={() => onSelectPlace(place)}
          className="group flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-line/90 bg-card px-3 py-2.5 text-left shadow-xs transition-all hover:border-primary/45 hover:bg-cream/40 hover:shadow-sm active:scale-[0.99]"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-extrabold text-primary">
            {idx + 1}
          </span>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[13px] font-bold text-ink group-hover:text-primary">
                {place.restaurant}
              </span>
              {typeof place.distance_km === 'number' && (
                <span className="shrink-0 whitespace-nowrap rounded-pill bg-grape-soft px-2 py-0.5 text-[10px] font-bold text-grape">
                  {formatDistanceBadge(place.distance_km)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
              {place.dish && (
                <span className="inline-flex max-w-[155px] items-center gap-1 truncate font-medium text-ink/85">
                  <UtensilsCrossed className="size-3 shrink-0 text-primary/80" />
                  <span className="truncate">{place.dish}</span>
                </span>
              )}
              {place.price && (
                <span className="shrink-0 whitespace-nowrap font-bold text-primary">
                  {place.price}
                </span>
              )}
              {place.hours && (
                <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-medium text-leaf-deep">
                  <Clock className="size-3 shrink-0" />
                  {place.hours}
                </span>
              )}
            </div>

            {place.address && (
              <p className="flex items-center gap-1 truncate text-[11px] text-muted">
                <MapPin className="size-3 shrink-0 text-muted/80" />
                <span className="truncate">{place.address}</span>
              </p>
            )}
          </div>

          <ChevronRight className="size-4 shrink-0 text-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
        </button>
      ))}

      {places.length > INITIAL_CARD_LIMIT && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-card/75 py-1.5 text-[11px] font-bold text-grape transition-colors hover:border-grape/40 hover:bg-grape-soft/40"
        >
          {expanded ? (
            <>
              <ChevronUp className="size-3.5" />
              Thu gọn danh sách
            </>
          ) : (
            <>
              <ChevronDown className="size-3.5" />
              Xem thêm {remaining} quán nữa
            </>
          )}
        </button>
      )}
    </div>
  );
}

export default function LocaviaChat({
  minTypingMs = 900,
  onSelectPlace,
  onPlacesReceived,
  onClose,
  compact = false,
  messages: controlledMessages,
  onMessagesChange,
  className = '',
}: LocaviaChatProps) {
  const t = useTranslations('assistantChat');
  const { user } = useAuth();
  const [internalMessages, setInternalMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(t('welcome')),
  ]);
  const messages = controlledMessages ?? internalMessages;
  const setMessages = onMessagesChange ?? setInternalMessages;

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  // Chỉ giữ tọa độ trong bộ nhớ phiên chat khi người dùng hỏi quán gần đây (RULE-03)
  const userLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  const pendingLocationRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const suggestions = [
    { key: 'nearby', icon: '📍', text: t('suggestions.nearby') },
    { key: 'breakfast', icon: '🍜', text: t('suggestions.breakfast') },
    { key: 'budget', icon: '🥢', text: t('suggestions.budget') },
    { key: 'itinerary', icon: '🗓️', text: t('suggestions.itinerary') },
  ];

  const handleReset = () => {
    if (isSending) return;
    setMessages([createWelcomeMessage(t('welcome'))]);
    setInput('');
    inputRef.current?.focus();
  };

  const sendText = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: formatCurrentTime(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    const startedAt = performance.now();

    try {
      const needsGpsNow =
        pendingLocationRef.current || NEARBY_HINT_RE.test(trimmed);
      if (needsGpsNow && !userLocationRef.current) {
        try {
          const pos = await getCurrentPosition();
          userLocationRef.current = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
        } catch {
          // Người dùng từ chối GPS hoặc chưa bật vị trí → vẫn gửi để AI nhắc bật GPS
        }
      }

      const apiMessages = nextHistory
        .filter((_, idx) => idx > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      const payload: {
        messages: { role: 'user' | 'assistant'; content: string }[];
        user_location?: { lat: number; lng: number };
      } = { messages: apiMessages };
      if (userLocationRef.current) {
        payload.user_location = userLocationRef.current;
      }

      // Đi qua backend: cần đăng nhập, có hạn mức lượt/ngày, AI chỉ dùng quán đã duyệt trong database
      let data: LocaviaChatResponse;
      try {
        data = await api<LocaviaChatResponse>('/assistant/chat', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } catch (err) {
        const elapsedErr = performance.now() - startedAt;
        if (elapsedErr < minTypingMs) await new Promise((r) => setTimeout(r, minTypingMs - elapsedErr));
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: 'assistant', content: chatErrorText(err), timestamp: formatCurrentTime() },
        ]);
        return;
      }
      pendingLocationRef.current = Boolean(data.needs_location);

      const elapsed = performance.now() - startedAt;
      if (elapsed < minTypingMs) {
        await new Promise((r) => setTimeout(r, minTypingMs - elapsed));
      }

      const replyPlaces = extractPlacesFromResponse(data);
      if (replyPlaces.length > 0) {
        onPlacesReceived?.(replyPlaces);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: data.reply || t('emptyReply'),
          timestamp: formatCurrentTime(),
          places: replyPlaces,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `net-${Date.now()}`, role: 'assistant', content: t('connectError'), timestamp: formatCurrentTime() },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  function chatErrorText(err: unknown): string {
    if (!(err instanceof ApiError) || err.isNetwork) return t('connectError');
    if (err.status === 401) return t('loginRequired');
    if (err.code === 'AI_QUOTA_EXCEEDED') return t('quotaExceeded');
    if (err.status === 429) return t('tooFast');
    if (err.code === 'AI_TIMEOUT') return t('timeout');
    if (err.status === 503) return t('unavailable');
    return t('errorStatus', { status: err.status });
  }

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    void sendText(input);
  };

  const showSuggestions = messages.length === 1 && !isSending;

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-[26px] border border-line/90 bg-card/95 text-ink shadow-float backdrop-blur-xl',
        className,
      )}
    >
      {/* Header */}
      <div
        className={cn(
          'flex items-center justify-between gap-2 border-b border-line/80 bg-linear-to-r from-grape-soft/85 via-cream/80 to-primary-soft/70',
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3',
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative grid size-9 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-grape-strong to-primary-strong text-white shadow-sm">
            <Sparkles className="size-4.5" strokeWidth={2.2} />
            <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-leaf ring-2 ring-card" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold tracking-tight text-ink">
              {t('title')}
            </h2>
            <p className="truncate text-[11px] font-medium text-muted">
              {t('subtitle')}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSending}
            aria-label={t('newChat')}
            title={t('newChat')}
            className="grid size-8 place-items-center rounded-xl bg-card/80 text-muted transition-colors hover:bg-card hover:text-ink active:scale-95 disabled:opacity-40"
          >
            <RotateCcw className="size-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              title={t('close')}
              className="grid size-8 place-items-center rounded-xl bg-card/80 text-muted transition-colors hover:bg-card hover:text-berry active:scale-95"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div
        className={cn(
          'flex-1 space-y-3 overflow-y-auto bg-cream/35',
          compact ? 'p-3' : 'p-4',
        )}
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={cn(
                'flex flex-col gap-1',
                isUser ? 'items-end' : 'items-start',
              )}
            >
              <div
                className={cn(
                  'flex max-w-[88%] items-end gap-1.5',
                  isUser && 'flex-row-reverse',
                )}
              >
                {!isUser && (
                  <span className="mb-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-grape-soft text-grape">
                    <Sparkles className="size-3.5" />
                  </span>
                )}
                <div
                  className={cn(
                    'whitespace-pre-wrap break-words px-3.5 py-2.5 text-[13px] leading-relaxed',
                    isUser
                      ? 'rounded-2xl rounded-br-md bg-linear-to-br from-primary-strong to-berry-strong font-medium text-white shadow-sm'
                      : 'rounded-2xl rounded-bl-md border border-line/80 bg-card text-ink shadow-xs',
                  )}
                >
                  {getMessageBubbleText(msg)}
                </div>
              </div>

              {!isUser && msg.places && msg.places.length > 0 && onSelectPlace && (
                <PlaceCardsList places={msg.places} onSelectPlace={onSelectPlace} />
              )}

              <span
                className={cn(
                  'text-[10px] font-medium text-muted',
                  isUser ? 'pr-1' : 'pl-8',
                )}
              >
                {msg.timestamp}
              </span>
            </div>
          );
        })}

        {user === null && (
          <div className="pl-7.5">
            <Link
              href="/login?next=%2F"
              className="inline-flex min-h-10 items-center rounded-pill bg-primary-strong px-4 text-sm font-semibold text-white shadow-sm"
            >
              {t('loginCta')}
            </Link>
          </div>
        )}

        {showSuggestions && (
          <div className="pt-1 pl-7.5">
            <p className="mb-1.5 text-[11px] font-semibold text-muted">
              {t('suggestionsLabel')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => void sendText(item.text)}
                  className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-card/90 px-3 py-1.5 text-xs font-semibold text-ink shadow-xs transition-all hover:border-grape/40 hover:bg-grape-soft/60 hover:text-grape active:scale-95"
                >
                  <span>{item.icon}</span>
                  <span>{item.text}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {isSending && (
          <div className="flex items-end gap-1.5">
            <span className="mb-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-grape-soft text-grape">
              <Sparkles className="size-3.5 animate-pulse" />
            </span>
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-line/80 bg-card px-3.5 py-2.5 shadow-xs">
              <div className="flex items-center gap-1">
                <span
                  className="size-1.5 animate-bounce rounded-full bg-grape"
                  style={{ animationDelay: '0ms' }}
                />
                <span
                  className="size-1.5 animate-bounce rounded-full bg-primary"
                  style={{ animationDelay: '140ms' }}
                />
                <span
                  className="size-1.5 animate-bounce rounded-full bg-sun"
                  style={{ animationDelay: '280ms' }}
                />
              </div>
              <span className="text-[11px] font-medium text-muted">
                {t('typing')}
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-line/80 bg-card/95 p-2.5"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-cream/45 px-2.5 py-1.5 transition-all focus-within:border-grape/60 focus-within:bg-card focus-within:ring-2 focus-within:ring-grape-soft">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={t('placeholder')}
            className="max-h-24 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[13px] text-ink placeholder:text-muted/80 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            aria-label={t('send')}
            title={t('send')}
            className="grid size-8.5 shrink-0 place-items-center rounded-xl bg-linear-to-br from-grape-strong to-primary-strong text-white shadow-sm transition-transform hover:brightness-105 active:scale-95 disabled:opacity-40"
          >
            <ArrowUp className="size-4" strokeWidth={2.5} />
          </button>
        </div>
      </form>
    </div>
  );
}
