'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { relevanceDimensions, type FoodCoverageGroup, type FoodIntelligenceOverview } from '@locavia/shared';
import { MAP_DISHES } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { DataMetricCard, DataStudioPageHeader, EmptyState, ErrorState, LoadingSkeleton } from '@/components/data-studio/StudioPrimitives';
import { foodStudioCall } from '@/lib/api/food-studio';

const panel = 'space-y-3 rounded-2xl border border-line bg-card p-4';

export default function IntelligencePage() {
  const t = useTranslations('foodStudio');
  const locale = useLocale() === 'en' ? 'en' : 'vi';
  const [data,setData] = useState<FoodIntelligenceOverview>();
  const [busy,setBusy] = useState(true);
  const [error,setError] = useState('');
  const load = async () => {
    setBusy(true); setError('');
    try { setData(await foodStudioCall<FoodIntelligenceOverview>('intelligence')); }
    catch (err) { setError(String(err)); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);
  const groupName = (row: FoodCoverageGroup, dish: boolean) => {
    if (!row.label) return t('unknown');
    return dish ? MAP_DISHES.find((item) => item.key === row.label)?.[locale] ?? row.label : row.label;
  };
  return <div className="space-y-5">
    <DataStudioPageHeader breadcrumb={t('intelligence')} title={t('intelligenceTitle')} description={t('intelligenceDescription')}
      actions={<Button variant="outline" size="sm" onClick={() => void load()} disabled={busy}>{t('refreshView')}</Button>} />
    {error && <ErrorState message={error} onRetry={load} />}
    {!data && busy && <LoadingSkeleton />}
    {data && <>
      <div className="grid gap-3 sm:grid-cols-3">
        <DataMetricCard label={t('publishedPlaces')} value={data.total} />
        <DataMetricCard label={t('studioEvidence')} value={data.managed} />
        <DataMetricCard label={t('legacyReferences')} value={data.legacyReferenceCount} />
      </div>
      {data.total === 0 && <EmptyState title={t('noPublishedTitle')} description={t('noPublishedHint')} />}
      <div className="grid gap-4 xl:grid-cols-2">
        {([['byDish',data.byDish],['byArea',data.byArea]] as const).map(([key,rows]) => <section key={key} className={panel}>
          <h2 className="font-semibold">{t(key)}</h2>
          {rows.length ? <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream"><tr>{[key,'publishedPlaces','field.price','field.hours','characteristics'].map((column) =>
                <th scope="col" key={column} className="px-2 py-2">{t(column)}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.label ?? 'unknown'}>
                <th scope="row" className="px-2 py-2">{groupName(row,key==='byDish')}</th>
                <td className="px-2 py-2">{row.count}</td><td className="px-2 py-2">{row.withPrice}</td>
                <td className="px-2 py-2">{row.withHours}</td><td className="px-2 py-2">{row.withLocalEvidence}</td>
              </tr>)}</tbody>
            </table>
          </div> : <p className="text-sm text-muted">{t('noSummary')}</p>}
        </section>)}
        <section className={panel}>
          <h2 className="font-semibold">{t('relevanceDistribution')}</h2>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['high','medium','low','unknown'] as const).map((level) =>
              <div key={level} className="rounded-xl bg-cream p-2"><dt className="text-xs">{t('relevanceClass.' + level)}</dt><dd className="text-lg font-bold">{data.relevance[level]}</dd></div>)}
          </dl>
          <p className="text-xs text-muted">{t('recommendThreshold',{ count:data.scoring.threshold })}</p>
          <details className="text-xs">
            <summary className="cursor-pointer font-semibold">{t('relevanceWeights')}</summary>
            <ul className="mt-2 space-y-1">
              {relevanceDimensions.map((key) => <li key={key}>{t('field.' + key)} · {data.scoring.weights[key]}</li>)}
            </ul>
          </details>
        </section>
        <section className={panel}>
          <h2 className="font-semibold">{t('sourceDistribution')}</h2>
          {!data.sources.length ? <p className="text-sm text-muted">{t('noSummary')}</p> : <ul className="space-y-1 text-xs">
            {data.sources.map((row) => <li key={row.platform} className="flex justify-between gap-2 border-b border-line py-1"><span>{row.platform}</span><strong>{row.count}</strong></li>)}
          </ul>}
        </section>
        {([['missing',data.missing],['staleFields',data.stale]] as const).map(([key,rows]) => <section key={key} className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t(key)}</h2>
          </div>
          {!rows.length ? <p className="text-sm text-muted">{t('noSummary')}</p> : <ul className="space-y-1 text-xs">
            {rows.map((row) => <li key={row.field} className="flex justify-between gap-2 border-b border-line py-1"><span>{t('field.' + row.field)}</span><strong>{row.count}</strong></li>)}
          </ul>}
        </section>)}
      </div>
      <section className={panel}>
        <h2 className="font-semibold">{t('opportunities')}</h2>
        {!data.opportunities.length ? <p className="text-sm text-muted">{t('noSummary')}</p> : <ul className="grid gap-2 sm:grid-cols-2">
          {data.opportunities.map((row) => <li key={(row.area ?? '') + ':' + row.field} className="flex justify-between gap-2 rounded-xl bg-cream p-2 text-xs">
            <span>{row.area ?? t('unknown')} · {t('field.' + row.field)}</span><strong>{row.count}</strong>
          </li>)}
        </ul>}
      </section>
    </>}
  </div>;
}
