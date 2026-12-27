'use client';

import { useEffect, useRef, useState } from 'react';
import { Banknote, ChevronRight, Clock3, Heart, MapPin, Navigation, Star, X } from 'lucide-react';
import type { Map } from 'maplibre-gl';
import { useTranslations } from 'next-intl';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { formatPrice, todayHours } from '@/components/place/place-bits';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { estimateMotorbikeMinutes, formatDistance, haversineMeters } from '@/lib/geo';
import { fetchPlaceFeedback } from '@/lib/api/places';
import { CART_PLACE, NHU_NGUYET_CARTS, pilotPopCaption } from './comic-pilot';
import { comicDishArt, getDish } from './dish-icons';

interface Props {
  map: Map;
  place: PlaceSummary;
  locale: 'vi' | 'en';
  userLocation: GeoPoint | null;
  onClose: () => void;
  onLocate: () => void;
}

export function ComicDishCard({ map, place, locale, userLocation, onClose, onLocate }: Props) {
  const t = useTranslations('place');
  const anchor = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(false);
  const [review, setReview] = useState<string>();
  const [failed, setFailed] = useState(false);
  const key = 'locavia:saved-place:' + place.id;
  const carts = place.id === CART_PLACE.id;
  const preview = place.id.startsWith('preview-');
  const name = locale === 'en' && place.nameEn || place.name;
  const dish = getDish(place.iconKey ?? place.dishType);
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
    void fetchPlaceFeedback(place.id).then(feedback => {
      const short = feedback.map(item => item.text?.trim()).find(text => text && text.length <= 48);
      if (active) setReview(short);
    }).catch(() => { /* The card can still display the dish caption. */ });
    return () => { active = false; };
  }, [place.id, preview]);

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
      clearance = carts && height >= 660 ? Math.min(42, width * 0.08) : 0;
      map.easeTo({
        center: pin,
        zoom: carts ? rowZoom : Math.max(16, map.getZoom()),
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
  }, [map, place.location, carts]);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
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
  }, [map, onClose, place.location]);

  const title = <h2>{name}{!preview && <ChevronRight size={18} />}</h2>;
  const route = <><Navigation size={17} />{t('directions')}</>;
  return (
    <div ref={anchor} className="dish-anchor" data-carts={carts || undefined}>
      <article className="dish-panel" aria-label={name}>
        <button className="dish-close" aria-label={t('closeCard')} onClick={onClose}><X size={18} /></button>
        <div className="dish-hero" data-art={art && dish.key}>
          <div className="dish-burst" />
          {!preview && <span className="dish-caption">{review || pilotPopCaption(place, locale)}</span>}
          <img src={art ?? '/icons/dishes/comic/' + dish.key + '.webp'} alt={dish[locale]} draggable={false} />
          <small>{preview ? t('preview') : place.isDemo ? t('demo') : t('illustration')}</small>
        </div>
        <div className="dish-body">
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
            {price && <span><Banknote />{price}</span>}
            {hours && <span title={t('hoursToday')}><Clock3 />{hours}</span>}
            {!preview && <Link href={`/places/${place.id}/checkin`}>{t('checkin')}</Link>}
          </div>
          <div className="dish-actions">
            {preview
              ? <a href={googleMapsDirectionsUrl(place.location)} target="_blank" rel="noreferrer">{route}</a>
              : <Link href={`/places/${place.id}/route`}>{route}</Link>}
            <button onClick={toggleSave} aria-pressed={saved}>
              <Heart size={18} fill={saved ? 'currentColor' : 'none'} />{saved ? t('savedPlace') : t('savePlace')}
            </button>
          </div>
          {failed && <p role="status">{t('saveFailed')}</p>}
        </div>
      </article>
    </div>
  );
}
