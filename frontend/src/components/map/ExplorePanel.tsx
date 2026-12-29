'use client';

import { useEffect, useRef, useState } from 'react';
import { Languages, Moon, Sun, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MEAL_CATEGORIES, type PlaceFilter } from '@locavia/shared';
import { useRouter } from '@/i18n/routing';
import { PANEL_QUERY, useMediaQuery } from '@/lib/use-media-query';
import { MobileSheet, type SheetSnap } from './MobileSheet';
import { PlaceList } from './PlaceList';
import type { MapPlace } from './map-menu';

export type AdvancedFilters = Pick<PlaceFilter, 'district' | 'mealCategory' | 'characteristic' | 'isLocal'>;

interface FilterProps {
  locale: 'vi' | 'en';
  places: MapPlace[];
  value: AdvancedFilters;
  update: (value: AdvancedFilters) => void;
  clear: () => void;
  close: () => void;
  dark: boolean;
  toggleTheme: () => void;
  total: number;
}

export function FilterPanel({ locale, places, value, update, clear, close, dark, toggleTheme, total }: FilterProps) {
  const t = useTranslations('map');
  const food = useTranslations('foodStudio');
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const districts = [...new Set(places.flatMap(p => p.district ? [p.district] : []))].sort((a,b) => a.localeCompare(b, locale));
  const characteristics = [...new Set(places.flatMap(p => p.localCharacteristics ?? []))];
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog ref={dialog} aria-label={t('filters')} className="explore-filter map-chrome"
      onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="grid gap-4 p-4">
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-black">{t('filters')}</h2>
          <button type="button" onClick={close} aria-label={t('close')}><X size={18} /></button>
        </header>
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">{t('mealFilter')}</legend>
          <div className="flex flex-wrap gap-2">
            {MEAL_CATEGORIES.map(key => (
              <button type="button" key={key} aria-pressed={value.mealCategory === key}
                onClick={() => update({ ...value, mealCategory: value.mealCategory === key ? null : key })}>
                {t(`mealCategory.${key}`)}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="grid gap-1 text-sm font-bold">{food('field.district')}
          <select value={value.district ?? ''} onChange={e => update({ ...value, district: e.target.value || null })}>
            <option value="">{t('all')}</option>
            {districts.map(d => <option key={d}>{d}</option>)}
          </select>
        </label>
        {characteristics.length > 0 && (
          <label className="grid gap-1 text-sm font-bold">{food('characteristics')}
            <select value={value.characteristic ?? ''} onChange={e => update({
              ...value, characteristic: characteristics.find(item => item === e.target.value) ?? null,
            })}>
              <option value="">{t('all')}</option>
              {characteristics.map(item => <option key={item} value={item}>{food('field.' + item)}</option>)}
            </select>
          </label>
        )}
        {(value.isLocal || places.some(p => p.isLocal)) && (
          <button type="button" aria-pressed={!!value.isLocal} onClick={() => update({ ...value, isLocal: !value.isLocal })}>#Local</button>
        )}
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <button type="button" className="flex-1" onClick={toggleTheme}>
            {dark ? <Sun size={16} /> : <Moon size={16} />}{t(dark ? 'themeLight' : 'themeDark')}
          </button>
          <button type="button" title={t('switchLanguage')} aria-label={t('switchLanguage')}
            onClick={() => router.replace('/' + window.location.search, { locale: locale === 'vi' ? 'en' : 'vi' })}>
            <Languages size={16} /> {locale === 'vi' ? 'EN' : 'VI'}
          </button>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={clear}>{t('clearFilters')}</button>
          <button type="button" className="explore-apply flex-1" onClick={close}>{t('done')} · {t('results', { count: total })}</button>
        </div>
      </div>
    </dialog>
  );
}

type ListProps = React.ComponentProps<typeof PlaceList> & { close: () => void };

export function ResultsPanel({ close, ...props }: ListProps) {
  const t = useTranslations('map');
  const wide = useMediaQuery(PANEL_QUERY);
  const [snap, setSnap] = useState<SheetSnap>('full');
  const header = (
    <div className="flex items-center justify-between text-sm font-extrabold">
      <h2>{t('listLabel')} · {props.places.length}</h2>
      <button type="button" className="flex items-center gap-1 px-2 py-1" onClick={close}>
        {t('viewMap')} <X size={16} />
      </button>
    </div>
  );
  if (wide === null) return null;
  return wide ? (
    <aside aria-label={t('listLabel')} className="map-chrome explore-list absolute top-42 bottom-24 left-4 z-20 flex w-90 flex-col">
      <div className="p-3">{header}</div>
      <PlaceList {...props} />
    </aside>
  ) : (
    <MobileSheet mode="list" label={t('listLabel')} snap={snap} onSnap={setSnap} header={header} topInset={144}>
      {snap !== 'peek' && <PlaceList {...props} />}
    </MobileSheet>
  );
}
