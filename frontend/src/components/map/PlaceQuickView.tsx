'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, BadgeCheck, ChevronDown, Clock, Info, MapPin, MapPinned, Navigation, Star, Wallet, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GeoPoint, PlaceDetail, PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { DistanceLine, formatPrice, IllustrationNote, PlaceThumb, todayHours } from '@/components/place/place-bits';
import { fetchPlace } from '@/lib/api/places';
import { cn, formatVnd } from '@/lib/utils';
import { dishVars, getDish } from './dish-icons';

/*
 * Nội dung thông tin quán dùng CHUNG cho bảng trái (tablet / máy tính) và bảng kéo (điện thoại):
 * - `PlaceImage`, `PlaceFacts` (loại món, món đặc trưng, địa chỉ, giá / giờ / đánh giá / khoảng cách, đặc trưng địa phương),
 *   `PlacePrimaryActions` (Chỉ đường + Check-in), `PlaceMenu` (thực đơn, dài thì thu bớt).
 * - Định dạng giá / giờ / khoảng cách lấy từ `place-bits` (cùng chỗ với danh sách và trang chi tiết); thiếu dữ liệu → "Chưa có thông tin".
 * Bảng trái và bảng kéo chỉ khác cách sắp xếp các khối, không có logic riêng.
 */

/** Tên hiển thị theo ngôn ngữ (tiếng Anh dùng tên tiếng Anh nếu có) */
export const placeName = (place: PlaceSummary, locale: 'vi' | 'en') => (locale === 'en' && place.nameEn) || place.name;

interface Props {
  place: PlaceSummary;
  userLocation: GeoPoint | null;
  onLocate: () => void;
  locale: 'vi' | 'en';
  /** Quay lại danh sách (giữ bộ lọc, vị trí cuộn, vùng bản đồ) */
  onBack: () => void;
}

/**
 * Bảng trái (tablet / máy tính): thông tin quán ngay trong bảng, có nút về danh sách.
 * Thứ tự: ảnh → tên → Chỉ đường, Check-in → loại món / món đặc trưng / địa chỉ / giá·giờ·đánh giá·khoảng cách → Chi tiết → thực đơn.
 */
export function PlaceQuickView({ place, userLocation, onLocate, locale, onBack }: Props) {
  const tm = useTranslations('map');
  const t = useTranslations('place');
  const dish = getDish(place.iconKey ?? place.dishType);
  const title = useRef<HTMLHeadingElement>(null);

  // Vừa mở quán → focus vào tên quán (danh sách đã ẩn nên focus không bị "rơi" về đầu trang)
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [place.id]);

  return (
    <article style={dishVars(dish)} aria-labelledby={`qv-${place.id}`} className="flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-pill pr-3 pl-2 text-sm font-semibold text-ink transition-colors hover:bg-ink/5"
        >
          <ArrowLeft className="size-4" />
          {tm('backToList')}
        </button>
        <button
          type="button"
          onClick={onBack}
          aria-label={tm('closePlace')}
          title={tm('closePlace')}
          className="grid size-9 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <X className="size-5" />
        </button>
      </div>

      <PlaceImage place={place} locale={locale} />
      <h2 ref={title} tabIndex={-1} id={`qv-${place.id}`} className="mt-3 text-xl leading-snug font-extrabold text-balance outline-none">
        {placeName(place, locale)}
      </h2>
      {/* Hành động chính ngay dưới tên: màn thấp (1024×768) vẫn thấy mà không phải cuộn */}
      <PlacePrimaryActions place={place} className="mt-3" />
      <PlaceFacts place={place} userLocation={userLocation} onLocate={onLocate} locale={locale} className="mt-4" />
      <Link href={`/places/${place.id}`} className={cn(buttonVariants({ variant: 'outline' }), 'mt-3 w-full')}>
        <Info />
        {t('viewDetail')}
      </Link>
      <PlaceMenu placeId={place.id} className="mt-4" />
    </article>
  );
}

/**
 * Loại món (+ đã xác minh / demo), tên đầy đủ (tuỳ chọn), món đặc trưng, địa chỉ,
 * khối giá / giờ hôm nay / đánh giá / khoảng cách, đặc trưng địa phương. Thiếu dữ liệu → "Chưa có thông tin".
 */
export function PlaceFacts({
  place,
  userLocation,
  onLocate,
  locale,
  fullName,
  className,
}: {
  place: PlaceSummary;
  userLocation: GeoPoint | null;
  onLocate: () => void;
  locale: 'vi' | 'en';
  /** Hiện lại tên đầy đủ (khi phần tóm tắt đã cắt tên) */
  fullName?: boolean;
  className?: string;
}) {
  const t = useTranslations('place');
  const food = useTranslations('foodStudio');
  const dish = getDish(place.iconKey ?? place.dishType);
  return (
    <div className={className}>
      <Badges place={place} label={dish[locale]} />
      {fullName && <p className="mt-1.5 text-base leading-snug font-extrabold">{placeName(place, locale)}</p>}
      <p className="mt-1.5 text-sm text-muted">
        {t('signature')}: <span className={cn('font-semibold', place.signatureDish ? 'text-ink' : 'text-muted')}>{place.signatureDish ?? t('noInfo')}</span>
      </p>
      <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{place.address}</span>
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2.5 rounded-2xl border border-line/80 bg-card p-3">
        <Info2 icon={<Wallet className="size-4" />} label={t('price')} value={formatPrice(place)} empty={t('noInfo')} />
        <Info2 icon={<Clock className="size-4" />} label={t('hoursToday')} value={todayHours(place.openingHours)} empty={t('noInfo')} />
        <Info2
          icon={<Star className="size-4" />}
          label={t('rating')}
          value={
            place.ratingAvg != null ? (
              <>
                {place.ratingAvg.toFixed(1)}
                {place.ratingCount ? <span className="font-medium text-muted" title={t('ratingCount', { count: place.ratingCount })}> ({place.ratingCount})</span> : null}
              </>
            ) : null
          }
          empty={t('noRating')}
        />
        <div className="col-span-3 border-t border-line/70 pt-2">
          <DistanceLine place={place} userLocation={userLocation} onLocate={onLocate} className="text-[13px]" />
        </div>
      </dl>
      {!!place.localCharacteristics?.length && (
        <p className="mt-2 text-xs text-muted">
          <span className="font-bold text-ink">{food('characteristics')}:</span> {place.localCharacteristics.map((r) => food('field.' + r)).join(' · ')}
        </p>
      )}
    </div>
  );
}

/** Hành động chính: Chỉ đường (nổi bật) + Check-in – dùng đúng các trang có sẵn */
export function PlacePrimaryActions({ place, className, size = 'md' }: { place: PlaceSummary; className?: string; size?: 'md' | 'lg' }) {
  const t = useTranslations('place');
  return (
    <div className={cn('flex gap-2', className)}>
      <Link href={`/places/${place.id}/route`} className={cn(buttonVariants({ size }), 'min-w-0 flex-1 px-3')}>
        <Navigation />
        <span className="truncate">{t('directions')}</span>
      </Link>
      <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size }), 'min-w-0 shrink-0 px-3')}>
        <span aria-hidden>📸</span>
        <span className="truncate">{t('checkin')}</span>
      </Link>
    </div>
  );
}

const MENU_PREVIEW = 6;

/** Thực đơn (lấy từ API chi tiết quán): đang tải → khung xám; không có → "Chưa có thông tin"; dài → 6 món đầu + nút xem hết */
export function PlaceMenu({ placeId, className }: { placeId: string; className?: string }) {
  const t = useTranslations('place');
  const menu = usePlaceMenu(placeId);
  const [allMenu, setAllMenu] = useState(false);
  const mainItems = menu ? menu.filter((m) => m.itemType !== 'side') : null;
  const sideItems = menu ? menu.filter((m) => m.itemType === 'side') : null;
  const shownMain = mainItems && !allMenu ? mainItems.slice(0, MENU_PREVIEW) : mainItems;
  const hasMore = Boolean(menu && ((mainItems && mainItems.length > MENU_PREVIEW) || (sideItems && sideItems.length > 0 && !allMenu && (mainItems?.length ?? 0) >= MENU_PREVIEW)));
  return (
    <section className={className} aria-labelledby={`menu-${placeId}`}>
      <h3 id={`menu-${placeId}`} className="text-sm font-extrabold">
        {t('menu')} {menu && menu.length > 0 && <span className="font-medium text-muted">({menu.length})</span>}
      </h3>
      {menu === null ? (
        <div className="mt-2 h-16 animate-pulse rounded-xl bg-cream" aria-hidden />
      ) : menu.length === 0 ? (
        <p className="mt-1.5 rounded-xl bg-ivory px-3 py-2 text-[13px] text-muted">{t('noInfo')}</p>
      ) : (
        <>
          {shownMain && shownMain.length > 0 && (
            <ul className="mt-1 divide-y divide-line/60 text-[13px]">
              {shownMain.map((item, idx) => (
                <li key={`${item.name}-${idx}`} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0 font-medium">
                    {item.isSignature && <span aria-label={t('signature')}>⭐ </span>}
                    {item.name}
                  </span>
                  <span className="shrink-0 font-semibold">{item.priceVnd != null ? formatVnd(item.priceVnd) : <span className="font-normal text-muted">{t('noInfo')}</span>}</span>
                </li>
              ))}
            </ul>
          )}
          {sideItems && sideItems.length > 0 && (allMenu || (mainItems?.length ?? 0) < MENU_PREVIEW) && (
            <div className="mt-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Gọi thêm / Ăn kèm</p>
              <ul className="mt-0.5 divide-y divide-line/50 text-[12px]">
                {sideItems.map((item, idx) => (
                  <li key={`${item.name}-${idx}`} className="flex items-start justify-between gap-3 py-1.5 text-muted">
                    <span className="min-w-0">{item.name}</span>
                    <span className="shrink-0 font-semibold text-ink/80">{item.priceVnd != null ? formatVnd(item.priceVnd) : '—'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {hasMore && (
            <button
              type="button"
              onClick={() => setAllMenu((v) => !v)}
              aria-expanded={allMenu}
              className="mt-1 inline-flex min-h-10 cursor-pointer items-center gap-1 text-[13px] font-semibold text-primary"
            >
              {allMenu ? t('menuLess') : t('menuAll', { count: menu.length })}
              <ChevronDown className={cn('size-4 transition-transform', allMenu && 'rotate-180')} aria-hidden />
            </button>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Điện thoại – phần CHI TIẾT của thẻ quán (cuộn bên dưới phần tóm tắt, thấy khi kéo lên):
 * cùng các khối với bảng trái – ảnh, thông tin, nút Chi tiết, thực đơn.
 */
export function PlaceSheetDetails({ place, userLocation, onLocate, locale, showFullName }: { place: PlaceSummary; userLocation: GeoPoint | null; onLocate: () => void; locale: 'vi' | 'en'; showFullName?: boolean }) {
  const t = useTranslations('place');
  const dish = getDish(place.iconKey ?? place.dishType);
  return (
    <div style={dishVars(dish)} className="pt-1">
      <PlaceImage place={place} locale={locale} />
      <PlaceFacts place={place} userLocation={userLocation} onLocate={onLocate} locale={locale} fullName={showFullName} className="mt-3" />
      <Link href={`/places/${place.id}`} className={cn(buttonVariants({ variant: 'outline' }), 'mt-3 w-full')}>
        <Info />
        {t('viewDetail')}
      </Link>
      <PlaceMenu placeId={place.id} className="mt-4" />
    </div>
  );
}

/**
 * Điện thoại – phần TÓM TẮT của thẻ quán (nằm ở đầu bảng kéo, luôn thấy kể cả khi thu gọn):
 * tên quán, món · giá (nếu có), nút "Chỉ đường" (chính) + Check-in, nút đóng.
 * Tên dài tối đa 2 dòng ở đây; nếu bị cắt thì tên đầy đủ hiện lại ở phần chi tiết.
 */
export function PlaceSheetSummary({ place, locale, onClose, onNameClamped }: { place: PlaceSummary; locale: 'vi' | 'en'; onClose: () => void; onNameClamped?: (clamped: boolean) => void }) {
  const t = useTranslations('place');
  const tm = useTranslations('map');
  const dish = getDish(place.iconKey ?? place.dishType);
  const price = formatPrice(place);
  const name = placeName(place, locale);
  const title = useRef<HTMLHeadingElement>(null);

  // Vừa mở thẻ quán → đưa focus vào tên quán (trình đọc màn hình đọc ngay), không cuộn trang
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [place.id]);

  useLayoutEffect(() => {
    const el = title.current;
    if (el) onNameClamped?.(el.scrollHeight > el.clientHeight + 1);
  }, [name, onNameClamped]);

  return (
    <div style={dishVars(dish)}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 ref={title} id={`qv-${place.id}`} tabIndex={-1} title={name} className="line-clamp-2 text-[17px] leading-snug font-extrabold outline-none">
            {name}
          </h2>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-(--dish)" />
            <span className="truncate">
              <span className="font-semibold text-ink">{(locale === 'vi' && place.signatureDish) || dish[locale]}</span>
              {price && <> · {price}</>}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tm('closePlace')}
          title={tm('closePlace')}
          className="-mt-1 -mr-1.5 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <X className="size-5" />
        </button>
      </div>
      <PlacePrimaryActions place={place} className="mt-2.5" />
    </div>
  );
}

/**
 * Điện thoại, chế độ Danh sách – hàng thao tác dưới thẻ quán đang chọn.
 * Dùng lại đúng các trang Chỉ đường / Check-in / Chi tiết như thẻ quán trên bản đồ; "Xem trên bản đồ" do nơi gọi xử lý.
 */
export function PlaceListActions({ place, onShowOnMap }: { place: PlaceSummary; onShowOnMap: () => void }) {
  const t = useTranslations('place');
  const tm = useTranslations('map');
  return (
    <div className="mt-1.5 grid grid-cols-2 gap-1.5 px-0.5" role="group" aria-label={place.name}>
      <button type="button" onClick={onShowOnMap} className={cn(buttonVariants({ variant: 'soft', size: 'md' }), 'min-w-0 gap-1.5 px-2 text-[13px]')}>
        <MapPinned />
        <span className="truncate">{tm('showOnMap')}</span>
      </button>
      <Link href={`/places/${place.id}/route`} className={cn(buttonVariants({ size: 'md' }), 'min-w-0 gap-1.5 px-2 text-[13px]')}>
        <Navigation />
        <span className="truncate">{t('directions')}</span>
      </Link>
      <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size: 'md' }), 'min-w-0 gap-1.5 px-2 text-[13px]')}>
        <span aria-hidden>📸</span>
        <span className="truncate">{t('checkin')}</span>
      </Link>
      <Link href={`/places/${place.id}`} className={cn(buttonVariants({ variant: 'outline', size: 'md' }), 'min-w-0 gap-1.5 px-2 text-[13px]')}>
        <Info />
        <span className="truncate">{t('detail')}</span>
      </Link>
    </div>
  );
}

/**
 * Thực đơn của quán (lấy một lần cho mỗi quán trong phiên): xem lại quán, đổi bố cục bảng trái ↔ bảng kéo
 * hay React dev chạy effect hai lần đều dùng chung một request. Lỗi thì bỏ khỏi bộ nhớ để lần sau thử lại.
 */
const menuRequests = new Map<string, Promise<PlaceDetail['menu']>>();
function loadMenu(placeId: string) {
  let req = menuRequests.get(placeId);
  if (!req) {
    req = fetchPlace(placeId).then((detail) => detail.menu ?? []);
    req.catch(() => menuRequests.delete(placeId));
    menuRequests.set(placeId, req);
  }
  return req;
}

/** Thực đơn chỉ có ở API chi tiết quán. null = đang tải */
function usePlaceMenu(placeId: string) {
  const [menu, setMenu] = useState<PlaceDetail['menu'] | null>(null);
  useEffect(() => {
    let cancelled = false;
    setMenu(null);
    loadMenu(placeId)
      .then((items) => !cancelled && setMenu(items))
      .catch(() => !cancelled && setMenu([]));
    return () => {
      cancelled = true;
    };
  }, [placeId]);
  return menu;
}

/** Ảnh quán 16:9 – ảnh thật phủ kín (không méo); không có → hình minh họa món + nhãn "Hình minh họa" */
function PlaceImage({ place, locale }: { place: PlaceSummary; locale: 'vi' | 'en' }) {
  const dish = getDish(place.iconKey ?? place.dishType);
  return (
    <div className="relative grid aspect-[16/9] w-full place-items-center overflow-hidden rounded-2xl dish-tint" aria-label={place.coverPhoto ? undefined : dish[locale]}>
      {place.coverPhoto ? (
        <PlaceThumb place={place} dish={dish} className="absolute inset-0" emojiClassName="text-6xl" />
      ) : (
        <>
          <span aria-hidden className="absolute -right-8 -bottom-10 size-40 rounded-full bg-(--dish) opacity-10" />
          <PlaceThumb place={place} dish={dish} className="size-28" emojiClassName="text-7xl" />
          <IllustrationNote place={place} className="absolute right-2 bottom-2" />
        </>
      )}
    </div>
  );
}

function Badges({ place, label }: { place: PlaceSummary; label: string }) {
  const t = useTranslations('place');
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="max-w-full truncate rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{label}</span>
      {place.isLocal && (
        <span className="rounded-pill border border-primary/40 bg-primary-soft px-2.5 py-0.5 text-xs font-extrabold text-primary">
          #Local
        </span>
      )}
      {place.verifiedAt && (
        <span className="inline-flex items-center gap-1 rounded-pill bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky">
          <BadgeCheck className="size-3.5" />
          {t('verified')}
        </span>
      )}
      {place.isDemo && <span className="rounded-pill bg-sun px-2.5 py-0.5 text-xs font-bold text-on-sun">{t('demo')}</span>}
    </div>
  );
}

function Info2({ icon, label, value, empty }: { icon: React.ReactNode; label: string; value: React.ReactNode | null; empty: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[11px] font-semibold text-muted">
        <span aria-hidden className="text-muted">
          {icon}
        </span>
        {label}
      </dt>
      <dd className={cn('mt-0.5 text-sm leading-snug font-bold break-words', value == null && 'text-[13px] font-medium text-muted')}>{value ?? empty}</dd>
    </div>
  );
}
