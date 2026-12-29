import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  collectionStatuses, discoveryGroups, relevanceDimensions, sourcePermissions, sourcePlatforms,
  type CollectionJob, type CollectorPage, type DiscoveryKeyword, type FoodExtractionInput,
  type RawCollection, type SourceRights,
} from '@locavia/shared';
import { Button } from '@/components/ui/button';
import { MAP_DISHES } from '@/components/map/dish-icons';
import type { CollectorApi } from '@/lib/api/collector';
import { CollectorField, inputClass, permissionDecisions, RightsFields, sectionClass, useCollectorError, useCollectorFormat } from './CollectorFields';

function PageActions({ offset, next, change }: { offset: number; next: number | null; change: (value: number) => void }) {
  const t = useTranslations('collector');
  return (
    <div className="flex flex-wrap gap-2">
      {offset > 0 && <Button type="button" size="sm" variant="outline" onClick={() => change(Math.max(0, offset - 30))}>{t('previous')}</Button>}
      {next !== null && <Button type="button" size="sm" variant="outline" onClick={() => change(next)}>{t('next')}</Button>}
    </div>
  );
}

export function CollectorJobs({ api, revision, onChanged, onManual, onSource }: {
  api: CollectorApi; revision: number; onChanged: () => void; onManual: (job: CollectionJob) => void; onSource: (id: string) => void;
}) {
  const t = useTranslations('collector');
  const format = useCollectorFormat();
  const errorText = useCollectorError();
  const errorRef = useRef(errorText);
  errorRef.current = errorText;
  const [page, setPage] = useState<CollectorPage<CollectionJob>>();
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState('');
  const [running, setRunning] = useState<string>();
  useEffect(() => {
    let active = true;
    void api.jobs(offset).then((result) => { if (active) setPage(result); })
      .catch((failure) => { if (active) setError(errorRef.current(failure)); });
    return () => { active = false; };
  }, [api, offset, revision]);

  async function action(job: CollectionJob, cancel: boolean) {
    if (cancel && !window.confirm(t('confirmCancel'))) return;
    setRunning(job.id);
    setError('');
    try {
      await (cancel ? api.cancel(job.id) : api.run(job.id));
      onChanged();
    } catch (failure) { setError(errorText(failure)); }
    finally { setRunning(undefined); }
  }

  return (
    <section id="jobs" className={sectionClass + ' scroll-mt-20'} aria-labelledby="jobs-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="jobs-heading" className="text-lg font-bold">{t('jobs')}</h2>
        <Button type="button" size="sm" variant="outline" onClick={() => { setError(''); onChanged(); }}>{t('refresh')}</Button>
      </div>
      <p className="text-sm text-muted">{t('jobsHint')}</p>
      {error && <p role="alert" className="text-sm text-primary">{error}</p>}
      {!error && !page && <p role="status" className="text-sm">{t('working')}</p>}
      {page?.items.length === 0 && <p className="text-sm text-muted">{t('noJobs')}</p>}
      <ul className="divide-y divide-line">
        {page?.items.map((job) => (
          <li key={job.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-1 text-xs">
              <p className="break-words text-sm font-semibold">{job.title || job.canonicalUrl || t('platforms.' + job.platform)}</p>
              <p className="text-muted">{t('platforms.' + job.platform)} · {t('status.' + job.status)} · {t('access.' + job.accessStatus)}</p>
              <p className="text-muted">{format.date(job.createdAt)} · {t('attempts', { count: format.number(job.attempts) })}</p>
              {job.errorCode && <p className="text-primary">{t.has('errors.' + job.errorCode) ? t('errors.' + job.errorCode) : t('errors.REQUEST_FAILED')}</p>}
            </div>
            <div className="flex flex-wrap items-start gap-2">
              {(job.canRun || job.canRetry) && <Button type="button" size="sm" variant="primary" disabled={!!running}
                onClick={() => void action(job, false)}>{running === job.id ? t('working') : job.canRetry ? t('retry') : t('run')}</Button>}
              {job.canCancel && <Button type="button" size="sm" variant="outline" disabled={!!running}
                onClick={() => void action(job, true)}>{t('cancel')}</Button>}
              {!job.sourceId && job.canonicalUrl && ['requires_manual_input', 'permission_required', 'unsupported', 'failed'].includes(job.status) &&
                <Button type="button" size="sm" variant="outline" onClick={() => onManual(job)}>{t('addContent')}</Button>}
              {job.sourceId && <Button type="button" size="sm" variant="outline" onClick={() => onSource(job.sourceId!)}>{t('sourceDetails')}</Button>}
            </div>
          </li>
        ))}
      </ul>
      {page && <PageActions offset={offset} next={page.nextOffset} change={setOffset} />}
    </section>
  );
}

const initialFilters = { q: '', platform: '', status: '', relevance: '', permission: 'storage', rights: '', aiReady: '', keyword: '' };
const relevance = ['high', 'medium', 'low', 'unknown'] as const;

export function CollectorInbox({ api, revision, keywords, onSource }: {
  api: CollectorApi; revision: number; keywords: DiscoveryKeyword[]; onSource: (id: string) => void;
}) {
  const t = useTranslations('collector');
  const format = useCollectorFormat();
  const errorText = useCollectorError();
  const errorRef = useRef(errorText);
  errorRef.current = errorText;
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState<CollectorPage<RawCollection>>();
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const filtersConfig = [
    ['platform', sourcePlatforms, 'platforms'],
    ['status', collectionStatuses.filter((state) => state === 'collected' || state === 'partial'), 'status'],
    ['relevance', relevance, 'relevance'],
    ['permission', sourcePermissions, 'permissions'],
    ['rights', permissionDecisions, 'decisions'],
    ['aiReady', ['true', 'false'], 'ai'],
  ] as const;

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ offset: String(offset) });
    Object.entries(filters).forEach(([key, value]) => { if (value) query.set(key, value); });
    void api.sources(query).then((result) => {
      if (active) { setPage(result); setError(''); }
    }).catch((failure) => { if (active) setError(errorRef.current(failure)); });
    return () => { active = false; };
  }, [api, filters, offset, revision]);

  return (
    <section id="inbox" className={sectionClass + ' scroll-mt-20'} aria-labelledby="inbox-heading">
      <h2 id="inbox-heading" className="text-lg font-bold">{t('inbox')}</h2>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        setOffset(0);
        setFilters({ ...initialFilters, ...Object.fromEntries(new FormData(event.currentTarget)) });
      }}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <CollectorField label={t('search')}>
            <input className={inputClass} name="q" type="search" autoComplete="off" maxLength={160} />
          </CollectorField>
          {filtersConfig.map(([key, options, group]) => (
            <CollectorField key={key} label={t('filters.' + key)}>
              <select className={inputClass} name={key} defaultValue={initialFilters[key]}>
                {key !== 'permission' && <option value="">{t('all')}</option>}
                {options.map((option) => <option key={option} value={option}>{t(group + '.' + option)}</option>)}
              </select>
            </CollectorField>
          ))}
          <CollectorField label={t('keyword')}>
            <select className={inputClass} name="keyword">
              <option value="">{t('all')}</option>
              {keywords.map((item) => <option key={item.id} value={item.id}>{item.text}</option>)}
            </select>
          </CollectorField>
        </div>
        <Button type="submit" size="sm" variant="outline">{t('applyFilters')}</Button>
      </form>
      {error && <p role="alert" className="text-sm text-primary">{error}</p>}
      {!error && !page && <p role="status" className="text-sm">{t('working')}</p>}
      {page?.items.length === 0 && <p className="text-sm text-muted">{t('noSources')}</p>}
      <ul className="divide-y divide-line">
        {page?.items.map((item) => (
          <li key={item.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-1">
              <p className="break-words text-sm font-semibold">{item.title || item.canonicalUrl || t('platforms.' + item.platform)}</p>
              <p className="text-xs text-muted">{t('platforms.' + item.platform)} · {t('status.' + item.collectionStatus)} · {format.date(item.collectedAt)}</p>
              <p className="text-xs font-semibold text-leaf-deep">
                {t('relevance.' + item.localRelevance.classification)} · {t('ai.' + item.aiReady)}
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => onSource(item.id)}>{t('sourceDetails')}</Button>
          </li>
        ))}
      </ul>
      {page && <PageActions offset={offset} next={page.nextOffset} change={setOffset} />}
    </section>
  );
}

export function SourceDetail({ api, id, onClose, onChanged, onExtract }: {
  api: CollectorApi; id: string; onClose: () => void; onChanged: () => void; onExtract?: (id: string) => void;
}) {
  const t = useTranslations('collector');
  const format = useCollectorFormat();
  const errorText = useCollectorError();
  const errorRef = useRef(errorText);
  errorRef.current = errorText;
  const extract = useTranslations('extraction');
  const dialog = useRef<HTMLDialogElement>(null);
  const [item, setItem] = useState<RawCollection>();
  const [rights, setRights] = useState<SourceRights>();
  const [handoff, setHandoff] = useState<FoodExtractionInput>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let active = true;
    void api.source(id).then((source) => {
      if (active) { setItem(source); setRights(source.rights); }
    }).catch((failure) => { if (active) setError(errorRef.current(failure)); });
    return () => { active = false; };
  }, [api, id]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await action(); } catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }

  function field(label: string, value?: ReactNode) {
    return value ? <div className="min-w-0"><dt className="text-xs font-bold">{label}</dt><dd className="whitespace-pre-wrap break-words text-sm">{value}</dd></div> : null;
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="source-detail-title"
      className="m-auto max-h-[88dvh] w-[min(94vw,48rem)] overflow-auto overscroll-contain rounded-2xl border border-line bg-card p-4 text-ink backdrop:bg-ink/60 sm:p-6">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="source-detail-title" className="min-w-0 break-words text-lg font-bold">{item?.title || t('sourceDetails')}</h2>
          <Button type="button" size="sm" variant="outline" onClick={() => dialog.current?.close()}>{t('close')}</Button>
        </div>
        {error && <p role="alert" className="text-sm text-primary">{error}</p>}
        {!error && !item && <p role="status" className="text-sm">{t('working')}</p>}
        {item && rights && (
          <>
            <dl className="grid gap-3">
              {field(t('url'), item.canonicalUrl && <a href={item.canonicalUrl} target="_blank" rel="noreferrer" className="break-all font-semibold text-primary underline">{item.canonicalUrl}</a>)}
              {field(t('collectedAt'), format.date(item.collectedAt))}
              {field(t('fields.publishedAt'), item.publishedAt && format.date(item.publishedAt))}
              {field(t('fields.pageReference'), item.pageReference)}
              {field(t('fields.body'), item.cleanedText)}
              {field(t('fields.transcript'), item.transcript)}
              {field(t('fields.notes'), item.notes)}
              {field(t('fields.placeNames'), item.placeNames?.join(', '))}
              {field(t('fields.dishes'), item.dishes?.join(', '))}
              {field(t('fields.priceNotes'), item.priceNotes)}
              {field(t('fields.hashtags'), item.hashtags?.join(' '))}
              {field(t('evidence'), t('relevance.' + item.localRelevance.classification) +
                (item.localRelevance.score === null ? '' : ' · ' + format.number(item.localRelevance.score) + '/100'))}
              {relevanceDimensions.map((key) => <div key={key}>{field(t('dimensions.' + key), item.localRelevance.evidence[key] ?? t('missingEvidence'))}</div>)}
            </dl>
            {item.metadata && <details className="text-sm"><summary>{t('metadata')}</summary>
              <pre className="mt-2 whitespace-pre-wrap break-all text-xs">{JSON.stringify(item.metadata, null, 2)}</pre>
            </details>}
            <details className="rounded-xl border border-line p-3">
              <summary className="cursor-pointer text-sm font-semibold">{t('editEvidence')}</summary>
              <form key={item.localRelevance.assessedAt} className="mt-3 space-y-3" onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const evidence = Object.fromEntries(relevanceDimensions.map((key) => [key, String(data.get(key) ?? '')]));
                void perform(async () => {
                  setItem(await api.relevance(item.id, evidence));
                  setHandoff(undefined);
                  onChanged();
                });
              }}>
                <p className="text-xs text-muted">{t('evidenceHint')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {relevanceDimensions.map((key) => (
                    <CollectorField key={key} label={t('dimensions.' + key)}>
                      <textarea className={inputClass} name={key} rows={2} maxLength={600} defaultValue={item.localRelevance.evidence[key]} />
                    </CollectorField>
                  ))}
                </div>
                <Button type="submit" size="sm" variant="outline" disabled={busy}>{t('saveEvidence')}</Button>
              </form>
            </details>
            <form className="space-y-3" onSubmit={(event) => {
              event.preventDefault();
              if (((item.rights.reference === 'allowed' && rights.reference !== 'allowed') || rights.storage !== 'allowed' || (rights.retentionUntil && Date.parse(rights.retentionUntil) <= Date.now())) &&
                  !window.confirm(t('confirmRightsPurge'))) return;
              void perform(async () => {
                const updated = await api.rights(item.id, rights);
                setItem(updated);
                setRights(updated.rights);
                setHandoff(undefined);
                onChanged();
              });
            }}>
              <RightsFields rights={rights} update={setRights} />
              <Button type="submit" size="sm" variant="outline" disabled={busy}>{t('saveRights')}</Button>
            </form>
            <p className="text-sm font-semibold">{t('ai.' + item.aiReady)}</p>
            {item.aiReady && onExtract && <Button type="button" size="sm" variant="outline" onClick={() => onExtract(item.id)}>{extract('openWithSource')}</Button>}
            {item.aiReady && <Button type="button" size="sm" variant="primary" disabled={busy}
              onClick={() => void perform(async () => { setHandoff(await api.aiInput(item.id)); })}>{t('aiPreview')}</Button>}
            {handoff && <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-cream/60 p-3 text-xs">{JSON.stringify(handoff, null, 2)}</pre>}
          </>
        )}
      </div>
    </dialog>
  );
}

const extraCategories = [
  'bun-mam', 'banh-trang-cuon-thit-heo', 'nem-lui', 'banh-mi', 'banh-canh', 'banh-beo', 'banh-nam',
  'banh-loc', 'com-ga', 'com-binh-dan', 'chao', 'xoi', 'oc', 'an-vat', 'do-uong-dia-phuong',
];
const categories = [...new Set([...MAP_DISHES.map(dish => dish.key), ...extraCategories])];

export function CollectorDiscovery({ api, keywords, onKeyword, onChanged }: {
  api: CollectorApi; keywords: DiscoveryKeyword[]; onKeyword: (id: string) => void; onChanged: () => void;
}) {
  const t = useTranslations('collector');
  const format = useCollectorFormat();
  const errorText = useCollectorError();
  const [group, setGroup] = useState('');
  const [area, setArea] = useState('');
  const [category, setCategory] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<DiscoveryKeyword>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locale = useLocale();
  const label = (key: string) => {
    const dish = MAP_DISHES.find((item) => item.key === key);
    return dish ? (locale === 'vi' ? dish.vi : dish.en) : t.has('categories.' + key) ? t('categories.' + key) : key;
  };
  const areas = [...new Set(keywords.flatMap((item) => item.area ? [item.area] : []))].sort();
  const matching = keywords.filter((item) => (showInactive || item.active) && (!group || item.group === group) &&
    (!area || item.area === area) && (!category || item.category === category));

  return (
    <section id="discovery" className={sectionClass + ' scroll-mt-20'} aria-labelledby="discovery-heading">
      <h2 id="discovery-heading" className="text-lg font-bold">{t('discovery')}</h2>
      <p className="text-sm text-muted">{t('discoveryHint')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <CollectorField label={t('group')}>
          <select className={inputClass} name="filterGroup" value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="">{t('all')}</option>
            {discoveryGroups.map((key) => <option key={key} value={key}>{t('groups.' + key)}</option>)}
          </select>
        </CollectorField>
        <CollectorField label={t('area')}>
          <select className={inputClass} name="filterArea" value={area} onChange={(event) => setArea(event.target.value)}>
            <option value="">{t('all')}</option>
            {areas.map((key) => <option key={key} value={key}>{key}</option>)}
          </select>
        </CollectorField>
        <CollectorField label={t('category')}>
          <select className={inputClass} name="filterCategory" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t('all')}</option>
            {categories.map((key) => <option key={key} value={key}>{label(key)}</option>)}
          </select>
        </CollectorField>
      </div>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" name="showInactive" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />
        {t('showInactive')}
      </label>
      {matching.length === 0 && <p className="text-sm text-muted">{t('noKeywords')}</p>}
      <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line px-3">
        {matching.map((item) => {
          const query = encodeURIComponent(item.text);
          return (
            <li key={item.id} className="grid gap-2 py-3 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <p className="break-words text-sm font-semibold">{item.text} {!item.active && <span className="text-muted">· {t('inactive')}</span>}</p>
                <p className="text-xs text-muted">{t('sourceCount', { count: format.number(item.sourceCount) })}
                  {item.lastCollectedAt && ' · ' + format.date(item.lastCollectedAt)}</p>
                {item.category && <p className="text-xs text-muted">{label(item.category)}</p>}
                <div className="flex flex-wrap gap-x-3 text-xs">
                  {[
                    ['Facebook', 'https://www.facebook.com/search/top/?q='],
                    ['TikTok', 'https://www.tiktok.com/search?q='],
                    [t('webSearch'), 'https://www.google.com/search?q='],
                  ].map(([label, base]) => (
                    <a key={base} href={base + query} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">{label}</a>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {item.active && <Button type="button" size="sm" variant="outline" onClick={() => onKeyword(item.id)}>{t('useKeyword')}</Button>}
                <Button type="button" size="sm" variant="outline" onClick={() => { setEditing(item); setError(''); }}>{t('edit')}</Button>
              </div>
            </li>
          );
        })}
      </ul>
      <form key={editing?.id ?? 'new'} className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const get = (name: string) => String(data.get(name) ?? '').trim();
        setBusy(true);
        setError('');
        void api.saveKeyword({
          text: get('text'), group: get('group') as DiscoveryKeyword['group'],
          area: get('area') || undefined, category: get('category') || undefined, active: data.has('active'),
        }, editing?.id).then(() => { setEditing(undefined); form.reset(); onChanged(); })
          .catch((failure) => setError(errorText(failure))).finally(() => setBusy(false));
      }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <CollectorField label={t('keyword')}>
            <input className={inputClass} name="text" autoComplete="off" required minLength={2} maxLength={160} defaultValue={editing?.text} />
          </CollectorField>
          <CollectorField label={t('group')}>
            <select className={inputClass} name="group" defaultValue={editing?.group ?? 'local'}>
              {discoveryGroups.map((key) => <option key={key} value={key}>{t('groups.' + key)}</option>)}
            </select>
          </CollectorField>
          <CollectorField label={t('area')}>
            <input className={inputClass} name="area" autoComplete="off" maxLength={100} defaultValue={editing?.area} />
          </CollectorField>
          <CollectorField label={t('category')}>
            <select className={inputClass} name="category" defaultValue={editing?.category ?? ''}>
              <option value="">{t('none')}</option>
              {categories.map((key) => <option key={key} value={key}>{label(key)}</option>)}
            </select>
          </CollectorField>
        </div>
        <label className="flex gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={editing?.active ?? true} />{t('active')}</label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" size="sm" disabled={busy}>{busy ? t('working') : editing ? t('saveKeyword') : t('newKeyword')}</Button>
          {editing && <Button type="button" size="sm" variant="outline" onClick={() => setEditing(undefined)}>{t('cancel')}</Button>}
        </div>
        {error && <p role="alert" className="text-sm text-primary">{error}</p>}
      </form>
    </section>
  );
}
