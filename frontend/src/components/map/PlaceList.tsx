'use client';

import { forwardRef } from 'react';
import { BadgeCheck, Bike, Clock, LoaderCircle, MapPin, RotateCcw, SearchX, Star, WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { Button } from '@/components/ui/button';
import { formatPrice, IllustrationNote, PlaceThumb, todayHours } from '@/components/place/place-bits';
import { formatDistance, haversineMeters } from '@/lib/geo';
import { cn } from '@/lib/utils';
import { dishVars, getDish } from './dish-icons';

export type ListLoad = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; network: boolean };

/** Bỏ đuôi ", Đà Nẵng" / ", Da Nang" cho gọn – địa chỉ đầy đủ vẫn ở thẻ xem nhanh & trang chi tiết */
export function shortAddress(address: string) {
  return address.replace(/,\s*(thành phố |tp\.?\s*)?(đà nẵng|da nang)(,?\s*(việt nam|vietnam))?\s*$/i, '').trim();
}

interface Props {
  /** Quán hiển thị trong danh sách (đã lọc; có thể đã giới hạn theo vùng bản đồ) */
  places: PlaceSummary[];
  /** Tổng số quán sau lọc (không giới hạn vùng) */
  total: number;
  /** true = danh sách đang giới hạn theo khung nhìn bản đồ */
  byViewport: boolean;
  load: ListLoad;
  /** Đã tải xong nhưng API không có quán nào */
  noPlacesAtAll: boolean;
  emptyMessage: string;
  selectedId: string | null;
  userLocation: GeoPoint | null;
  locale: 'vi' | 'en';
  onSelect: (place: PlaceSummary) => void;
  onHover: (id: string | null) => void;
  onRetry: () => void;
  onClearFilters: () => void;
  /** Đưa bản đồ về khung chứa toàn bộ kết quả */
  onShowAll: () => void;
  filtering: boolean;
  /** Thao tác hiện ngay dưới thẻ quán đang chọn (điện thoại, chế độ Danh sách: Xem trên bản đồ / Chỉ đường / …) */
  renderActions?: (place: PlaceSummary) => React.ReactNode;
  /** Tiêu đề đọc cho trình đọc màn hình của danh sách */
  label?: string;
  className?: string;
}

/**
 * Danh sách quán đồng bộ với bản đồ: cùng nguồn dữ liệu (kết quả `matchesFilter`) với marker.
 * Rê chuột / focus vào thẻ → marker tương ứng nổi lên; bấm thẻ → chọn quán (giống bấm marker).
 */
export const PlaceList = forwardRef<HTMLDivElement, Props>(function PlaceList(
  { places, total, byViewport, load, noPlacesAtAll, emptyMessage, selectedId, userLocation, locale, onSelect, onHover, onRetry, onClearFilters, onShowAll, filtering, renderActions, label, className },
  ref,
) {
  const t = useTranslations('map');

  return (
    <div ref={ref} className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 [scrollbar-gutter:stable]', className)}>
      {load.kind === 'loading' && (
        <div role="status" aria-busy="true">
          <p className="sr-only">{t('loading')}</p>
          <p className="flex items-center gap-2 px-1 py-2 text-sm font-medium text-muted" aria-hidden>
            <LoaderCircle className="size-4 animate-spin text-primary" />
            {t('loading')}
          </p>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="mb-2 flex gap-3 rounded-2xl border border-line/70 bg-card p-2.5">
              <div className="size-[72px] shrink-0 animate-pulse rounded-xl bg-cream" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-4 w-3/4 animate-pulse rounded bg-cream" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-cream" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-cream" />
              </div>
            </div>
          ))}
        </div>
      )}

      {load.kind === 'error' && (
        <StateCard icon={<WifiOff className="size-5 text-berry" />} role="alert" text={t(load.network ? 'errorNetwork' : 'errorServer')}>
          <Button size="sm" variant="soft" onClick={onRetry}>
            <RotateCcw />
            {t('retry')}
          </Button>
        </StateCard>
      )}

      {load.kind === 'ready' && total === 0 && (
        <StateCard icon={<SearchX className="size-5 text-muted" />} role="status" text={emptyMessage}>
          {!noPlacesAtAll && filtering && (
            <Button size="sm" variant="soft" onClick={onClearFilters}>
              {t('clearFilters')}
            </Button>
          )}
        </StateCard>
      )}

      {load.kind === 'ready' && total > 0 && byViewport && places.length === 0 && (
        <StateCard icon={<MapPin className="size-5 text-muted" />} role="status" text={t('noneInView')}>
          <Button size="sm" variant="soft" onClick={onShowAll}>
            {t('showAll', { count: total })}
          </Button>
        </StateCard>
      )}

      {places.length > 0 && (
        <ul className="space-y-2" aria-label={label ?? t('listLabel')}>
          {places.map((p) => (
            <li key={p.id}>
              <PlaceCard place={p} active={p.id === selectedId} userLocation={userLocation} locale={locale} onSelect={onSelect} onHover={onHover} />
              {renderActions && p.id === selectedId && renderActions(p)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

function StateCard({ icon, text, role, children }: { icon: React.ReactNode; text: string; role: 'alert' | 'status'; children?: React.ReactNode }) {
  return (
    <div role={role} className="mt-1 flex flex-col items-start gap-3 rounded-2xl border border-line/80 bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <p className="text-sm leading-relaxed font-medium">{text}</p>
      </div>
      {children}
    </div>
  );
}

/** Thẻ quán trong danh sách: ảnh, tên, món, địa chỉ gọn, giá · giờ hôm nay · đánh giá · khoảng cách (chỉ khi có dữ liệu) */
function PlaceCard({
  place,
  active,
  userLocation,
  locale,
  onSelect,
  onHover,
}: {
  place: PlaceSummary;
  active: boolean;
  userLocation: GeoPoint | null;
  locale: 'vi' | 'en';
  onSelect: (place: PlaceSummary) => void;
  onHover: (id: string | null) => void;
}) {
  const t = useTranslations('place');
  const dish = getDish(place.iconKey ?? place.dishType);
  const name = (locale === 'en' && place.nameEn) || place.name;
  const price = formatPrice(place);
  const hours = todayHours(place.openingHours);
  const distance = userLocation ? haversineMeters(userLocation, place.location) : null;
  const subtitle = (locale === 'vi' && place.signatureDish) || dish[locale];

  return (
    <button
      type="button"
      data-place-card={place.id}
      aria-current={active ? 'true' : undefined}
      onClick={() => onSelect(place)}
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(place.id)}
      onBlur={() => onHover(null)}
      style={dishVars(dish)}
      className={cn(
        'group flex w-full cursor-pointer gap-3 rounded-2xl border bg-card p-2.5 text-left transition-[border-color,box-shadow] duration-150',
        active ? 'border-primary shadow-[0_0_0_3px_var(--color-primary-soft)]' : 'border-line/80 hover:border-ink/20 hover:shadow-sm',
      )}
    >
      <span className="relative grid size-[72px] shrink-0 place-items-center overflow-hidden rounded-xl dish-tint">
        <PlaceThumb place={place} dish={dish} className={place.coverPhoto ? undefined : 'size-12'} emojiClassName="text-4xl" />
        <IllustrationNote place={place} className="absolute bottom-1 text-[8px]" />
      </span>
      <span className="min-w-0 flex-1 py-0.5">
        <span className="flex items-start gap-1">
          <span className="line-clamp-2 text-[15px] leading-snug font-bold">{name}</span>
          {place.verifiedAt && <BadgeCheck className="mt-0.5 size-4 shrink-0 text-sky" aria-label={t('verified')} />}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-(--dish)" />
          <span className="truncate font-medium">{subtitle}</span>
          {place.isLocal && (
            <span className="shrink-0 rounded-pill border border-primary/40 bg-primary-soft px-1.5 py-0.5 text-[10px] font-extrabold text-primary">
              #Local
            </span>
          )}
          {place.isDemo && <span className="shrink-0 rounded-pill bg-sun px-1.5 text-[10px] font-bold text-on-sun">{t('demo')}</span>}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">{shortAddress(place.address)}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-semibold text-ink">
          {price && <span>{price}</span>}
          {hours && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3 text-muted" aria-hidden />
              {hours}
            </span>
          )}
          {place.ratingAvg != null && (
            <span className="inline-flex items-center gap-0.5">
              <Star className="size-3 fill-sun text-sun" aria-hidden />
              {place.ratingAvg.toFixed(1)}
              {place.ratingCount ? <span className="font-medium text-muted">({place.ratingCount})</span> : null}
            </span>
          )}
          {distance != null && (
            <span className="inline-flex items-center gap-1" title={t('straightLine')}>
              <Bike className="size-3 text-sky" aria-hidden />
              {formatDistance(distance)}
              <span className="font-medium text-muted">{t('straightShort')}</span>
            </span>
          )}
          {!price && !hours && place.ratingAvg == null && distance == null && <span className="font-medium text-muted">{t('noInfo')}</span>}
        </span>
      </span>
    </button>
  );
}
