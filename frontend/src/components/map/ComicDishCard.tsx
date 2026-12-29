'use client';

import { useEffect, useRef, useState } from 'react';
import { Banknote, ChevronLeft, ChevronRight, Clock3, Heart, List, MapPin, Navigation, Star, X } from 'lucide-react';
import type { Map } from 'maplibre-gl';
import { useTranslations } from 'next-intl';
import type { GeoPoint } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { formatPrice, todayHours } from '@/components/place/place-bits';
import { estimateMotorbikeMinutes, formatDistance, haversineMeters } from '@/lib/geo';
import { fetchPlace, fetchPlaceFeedback } from '@/lib/api/places';
import { formatVnd } from '@/lib/utils';
import { canOpenDirections } from '@/lib/place-directory';
import { CART_PLACE, NHU_NGUYET_CARTS, pilotPopCaption } from './comic-pilot';
import { type Dish, comicDishArt, comicDishSrc, getDish, menuDish } from './dish-icons';
import { DEV_SHOP_SITE } from './architecture-sites';
import { isDevNoodleShop, summaryMenu, type MapPlace, type MenuItem } from './map-menu';

interface Props {
  map: Map;
  place: MapPlace;
  locale: 'vi' | 'en';
  userLocation: GeoPoint | null;
  initialItem?: string;
  onDirections: (dish: Dish, itemName?: string) => void;
  onClose: () => void;
  onLocate: () => void;
}

export function ComicDishCard({ map, place, locale, userLocation, onClose, onLocate, onDirections, initialItem }: Props) {
  const t = useTranslations('place');
  const anchor = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(false);
  const [review, setReview] = useState<string>();
  const [failed, setFailed] = useState(false);
  const key = 'locavia:saved-place:' + place.id;
  const carts = place.id === CART_PLACE.id;
  const devShop = isDevNoodleShop(place);
  const preview = place.id.startsWith('preview-');
  const name = locale === 'en' && place.nameEn || place.name;
  const [liveMenu, setLiveMenu] = useState<MenuItem[]>();
  const [choice, setChoice] = useState<{ name: string; match?: string } | undefined>(
    initialItem ? { name: initialItem, match: place.matchedItem } : undefined,
  );
  const [expanded, setExpanded] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = liveMenu ?? summaryMenu(place);
  const preferred = choice && choice.match === place.matchedItem ? choice.name : place.matchedItem;
  const index = Math.max(0, menu.findIndex(item => preferred ? item.name === preferred : item.isSignature));
  const item = menu[index];
  const dish = menuDish(getDish(place.iconKey ?? place.dishType), item?.name);
  const art = comicDishArt(dish);
  const price = formatPrice(place);
  const hours = todayHours(place.openingHours);
  const distance = userLocation && haversineMeters(userLocation, place.location);

  useEffect(() => {
    try {
      setSaved(localStorage.getItem(key) !== null);
    } catch {
      setSaved(false);
    }
  }, [key]);

  useEffect(() => {
    if (preview) return;
    let active = true;
    // Prices are only present on the detail endpoint. Fetch for the open card only.
    void fetchPlace(place.id).then(detail => {
      if (active) setLiveMenu(detail.menu);
    }).catch(() => { /* Keep the menu names from the map response. */ });
    void fetchPlaceFeedback(place.id).then(feedback => {
      const short = feedback.map(item => item.text?.trim()).find(text => text && text.length <= 48);
      if (active) setReview(short);
    }).catch(() => { /* The card can still display the dish caption. */ });
    return () => { active = false; };
  }, [place.id, place.menuNames, preview]);

  function chooseItem(next: number) {
    const selected = menu[(next + menu.length) % menu.length];
    setChoice({ name: selected.name, match: place.matchedItem });
    if (expanded) {
      setExpanded(false);
      menuButton.current?.focus({ preventScroll: true });
    }
  }

  function toggleSave() {
    try {
      if (saved) localStorage.removeItem(key);
      else localStorage.setItem(key, place.name);
      setSaved(!saved);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    const root = anchor.current!;
    root.querySelector<HTMLButtonElement>('.dish-close')?.focus({ preventScroll: true });
    const pin = place.location;
    // Leave the roofs and seating visible below the pointer for the whole row.
    let clearance = 0;
    function position() {
      const { x, y } = map.project(pin);
      root.style.transform = `translate3d(${x}px, ${y - clearance}px, 0)`;
    }
    function focus() {
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const vertical = height < 530 ? height / 2 - 94 : Math.min(height / 2 - 114, 224);
      // Reserve space for the right-hand controls on phones.
      const rowWidth = Math.max(200, width - 118);
      const rowZoom = Math.min(19.6, 18.25 + Math.log2(rowWidth / 310));
      clearance = devShop && height >= 650 ? 58 : carts && height >= 660 ? Math.min(42, width * 0.08) : 0;
      map.easeTo({
        center: pin,
        zoom: devShop ? (width < 600 ? 19.25 : 19.8) : carts ? rowZoom : Math.max(16, map.getZoom()),
        ...(devShop && map.getPitch() > 0 ? { bearing: DEV_SHOP_SITE.previewAngle.bearing } : {}),
        ...(carts && map.getPitch() > 0 ? { bearing: -NHU_NGUYET_CARTS.model3d.rotationDeg } : {}),
        offset: [!carts && width >= 900 ? width * 0.14 : 0, Math.min(vertical + clearance, height / 2 - 94)],
        duration: reduced ? 0 : 550,
      });
    }
    position();
    map.on('move', position);
    map.on('resize', focus);
    focus();
    return () => {
      map.off('move', position);
      map.off('resize', focus);
    };
  }, [map, place.location, carts, devShop]);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (expanded) {
        setExpanded(false);
        menuButton.current?.focus({ preventScroll: true });
      } else onClose();
    }
    document.addEventListener('keydown', escape);
    function dismissOutside() {
      const { x, y } = map.project(place.location);
      const container = map.getContainer();
      if (x < 0 || y < 0 || x > container.clientWidth || y > container.clientHeight || map.getZoom() < 14) onClose();
    }
    map.on('moveend', dismissOutside);
    map.on('click', onClose);
    return () => {
      document.removeEventListener('keydown', escape);
      map.off('moveend', dismissOutside);
      map.off('click', onClose);
    };
  }, [map, onClose, place.location, expanded]);

  const title = <h2>{name}{!preview && <ChevronRight size={18} />}</h2>;
  const route = <><Navigation size={17} />{t('directions')}</>;
  return (
    <div ref={anchor} className="dish-anchor" data-carts={carts || undefined}>
      <article className="dish-panel" aria-label={name} data-menu={item ? 'true' : undefined}>
        <button className="dish-close" aria-label={t('closeCard')} onClick={onClose}><X size={18} /></button>
        <div className="dish-hero" data-art={art && dish.key}>
          <div className="dish-burst" />
          {!preview && <span className="dish-caption">{review || pilotPopCaption(place, locale)}</span>}
          <img src={comicDishSrc(dish)} alt={dish[locale]} draggable={false} />
          <small>{place.pendingPreview ? t('pendingPreview') : preview && !devShop ? t('preview') : place.isDemo ? t('demo') : t('illustration')}</small>
        </div>
        <div className="dish-body">
          {item && (
            <div className="dish-menu">
              <div className="dish-menu-nav">
                {menu.length > 1 && <button type="button" onClick={() => chooseItem(index - 1)} aria-label={t('prevDish')}><ChevronLeft /></button>}
                <div aria-live="polite" aria-atomic="true">
                  <strong>{item.name}</strong>
                  <span>{item.priceVnd == null ? t('noMenuPrice') : formatVnd(item.priceVnd)}</span>
                </div>
                {menu.length > 1 && <button type="button" onClick={() => chooseItem(index + 1)} aria-label={t('nextDish')}><ChevronRight /></button>}
              </div>
              {menu.length > 1 && (
                <button type="button" ref={menuButton} className="dish-menu-toggle" aria-expanded={expanded}
                  onClick={() => setExpanded(value => !value)}>
                  {expanded ? <ChevronLeft /> : <List />} {t('menu')}
                </button>
              )}
              {expanded && (
                <ul className="dish-menu-list" aria-label={t('menu')}>
                  {menu.map((entry, i) => (
                    <li key={entry.name + i}>
                      <button type="button" aria-current={i === index ? 'true' : undefined} onClick={() => chooseItem(i)}>
                        <span>{entry.name}</span>
                        <b>{entry.priceVnd == null ? t('noMenuPrice') : formatVnd(entry.priceVnd)}</b>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {!expanded && <>
            <div className="dish-meta">
              {distance == null
                ? <button onClick={onLocate} title={t('showDistance')}><MapPin />{t('distance')}</button>
                : <span title={t('straightLine') + ' · ' + t('aboutMinutes', { minutes: estimateMotorbikeMinutes(distance) })}>
                    <MapPin />{formatDistance(distance)} · {t('shortMinutes', { minutes: estimateMotorbikeMinutes(distance) })}
                  </span>}
              {place.ratingAvg != null && <strong><Star />{place.ratingAvg.toFixed(1)}</strong>}
              <em>{place.district ?? dish[locale]}</em>
            </div>
            {preview ? title : <Link href={`/places/${place.id}`} aria-label={t('detail') + ' ' + name}>{title}</Link>}
            <p className="dish-address">{place.address}</p>
            <div className="dish-facts">
              {carts && <span><Clock3 />{t('eveningCarts')}</span>}
              {!item && price && <span><Banknote />{price}</span>}
              {hours && <span title={t('hoursToday')}><Clock3 />{hours}</span>}
              {!preview && <Link href={`/places/${place.id}/checkin`}>{t('checkin')}</Link>}
            </div>
          </>}
          <div className="dish-actions">
            {canOpenDirections(place) && (
              <button type="button" className="dish-directions" onClick={() => onDirections(dish, item?.name)}>{route}</button>
            )}
            <button type="button" onClick={toggleSave} aria-pressed={saved}>
              <Heart size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? t('savedPlace') : t('savePlace')}
            </button>
          </div>
          {failed && <p role="status">{t('saveFailed')}</p>}
        </div>
      </article>
    </div>
  );
}
