'use client';

import { useTranslations } from 'next-intl';
import type { PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { googleMapsDirectionsUrl } from '@/lib/directions';

export function PlaceBottomSheet({ place, onClose }: { place: PlaceSummary | null; onClose: () => void }) {
  const t = useTranslations('place');
  if (!place) return null;
  const price =
    place.priceMinVnd != null
      ? `${place.priceMinVnd.toLocaleString('vi-VN')}–${place.priceMaxVnd?.toLocaleString('vi-VN') ?? '?'}đ`
      : t('noInfo');
  return (
    <div
      role="dialog"
      style={{
        position: 'absolute', left: 0, right: 0, bottom: 56, background: '#fff',
        borderRadius: '16px 16px 0 0', padding: 16, boxShadow: '0 -4px 20px rgba(0,0,0,.15)',
      }}
    >
      <button onClick={onClose} aria-label="close" style={{ float: 'right' }}>×</button>
      <h2 style={{ margin: 0 }}>{place.name}</h2>
      <p>{place.address}</p>
      <p>
        {t('price')}: {price}
        {place.ratingAvg != null && ` · ★ ${place.ratingAvg}`}
      </p>
      <div style={{ display: 'flex', gap: 12 }}>
        <a href={googleMapsDirectionsUrl(place.location)} target="_blank" rel="noreferrer">{t('directions')}</a>
        <Link href={`/places/${place.id}`}>{t('detail')}</Link>
        <Link href={`/places/${place.id}/checkin`}>{t('checkin')}</Link>
      </div>
    </div>
  );
}
