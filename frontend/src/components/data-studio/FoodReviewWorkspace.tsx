'use client';

import { ContentStatus, foodFields, foodRequiredFields, foodSourceRelations, type FoodCaseDetail, type FoodCaseSummary,
  type FoodFact, type FoodFactValue, type FoodField, type FoodSourceRelation, type RawCollection,
} from '@locavia/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { collectorApi } from '@/lib/api/collector';
import { foodVerificationApi as verification } from '@/lib/api/food-studio';
import { Link } from '@/i18n/routing';
import { SourceDetail } from './CollectorWorkspace';
import { EmptyState, ErrorState, LoadingSkeleton, ReviewStatusLabel } from './StudioPrimitives';

const collector = collectorApi();
const inputClass = 'w-full rounded-xl border border-line bg-card px-3 py-2 text-sm';
const panel = 'min-w-0 space-y-3 rounded-2xl border border-line bg-card p-4';
const asText = (value: FoodFactValue | null | undefined) => value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
const formats: Partial<Record<FoodField, string>> = {
  coordinates: '{"lat":16.0,"lng":108.0}',
  price: '{"minVnd":null,"maxVnd":45000}',
  hours: '{"mon":"06:00-10:00","tue":"closed"}',
  menu: '[{"name":"…","priceVnd":null,"isSignature":true}]',
};

export function SourcePicker({ onSelect, aiOnly = false }: { onSelect: (source: RawCollection) => void; aiOnly?: boolean }) {
  const t = useTranslations('foodStudio');
  const [query, setQuery] = useState('');
  const [sources, setSources] = useState<RawCollection[]>([]);
  const [offset, setOffset] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [lastQuery, setLastQuery] = useState('');
  const search = async (next: number, term: string) => {
    setBusy(true);
    setError('');
    try {
      const page = await collector.sources(new URLSearchParams({ q: term, offset: String(next), ...(aiOnly ? { aiReady:'true' } : {}) }));
      const available = page.items.filter((source) => source.rights.reference === 'allowed' && source.rights.storage === 'allowed');
      setSources((previous) => next === 0 ? available : [...previous, ...available]);
      setLastQuery(term);
      setOffset(page.nextOffset);
      setSearched(true);
    } catch (err) {
      setError(String(err));
    } finally { setBusy(false); }
  };
  return <div className="space-y-2">
    <label className="block text-xs font-semibold">{t('findSource')}
      <input className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} />
    </label>
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void search(0, query)}>{t('search')}</Button>
      {offset != null && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void search(offset, lastQuery)}>{t('more')}</Button>}
      <Link href="/admin/data-studio/collector" className="self-center text-xs font-semibold text-primary">{t('collector')}</Link>
    </div>
    {error && <p role="alert" className="text-xs text-primary">{error}</p>}
    {searched && !sources.length && <p className="text-xs text-muted">{t('noSources')}</p>}
    <ul className="max-h-44 space-y-1 overflow-auto">
      {sources.map((source) => <li key={source.id}>
        <button type="button" className="w-full break-all rounded-lg bg-cream px-3 py-2 text-left text-xs" onClick={() => onSelect(source)}>
          {source.platform} · {source.title ?? source.canonicalUrl ?? source.pageReference ?? source.id}
        </button>
      </li>)}
    </ul>
  </div>;
}

export function FoodReviewWorkspace({ duplicates = false, children }: { duplicates?: boolean; children?: ReactNode }) {
  const t = useTranslations('foodStudio');
  const extraction = useTranslations('extraction');
  const [cases, setCases] = useState<FoodCaseSummary[]>([]);
  const [detail, setDetail] = useState<FoodCaseDetail>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true);
    try { setCases(await verification.list()); setError(''); }
    catch (err) { setError(String(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const view = async (operation: () => Promise<FoodCaseDetail>) => {
    setBusy(true);
    setError('');
    try {
      const row = await operation();
      setDetail(row);
      setCases((previous) => previous.some((old) => old.id === row.id)
        ? previous.map((old) => old.id === row.id ? row : old) : [row, ...previous]);
    } catch (err) { setError(String(err)); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('case');
    if (id && /^[0-9a-f-]{36}$/i.test(id)) void view(() => verification.detail(id));
  }, []);
  return <div className="space-y-5">
    {error && <ErrorState message={error} onRetry={detail ? () => void view(() => verification.detail(detail.id)) : load} />}
    {!duplicates && <details className={panel}>
      <summary className="cursor-pointer text-sm font-semibold">{t('manualCase')}</summary>
      <SourcePicker onSelect={(source) => { if (!busy) void view(() => verification.create(source.id)); }} />
    </details>}
    {loading ? <LoadingSkeleton rows={3} /> : !cases.length && !error ? <EmptyState title={t('emptyCases')} description={t('emptyCasesHint')} /> :
      <label className="block text-sm font-semibold">{t('chooseCase')}
        <select className={inputClass} aria-busy={busy} disabled={busy} value={detail?.id ?? ''} onChange={(event) => {
          if (event.target.value) void view(() => verification.detail(event.target.value));
        }}>
          <option value="">{t('chooseCase')}</option>
          {cases.map((row) => <option key={row.id} value={row.id}>
            {row.name ?? (row.suggestedName ? extraction('dishNameSuggestion', { name: row.suggestedName }) : t('unknown'))}
            {' · '}{row.address ?? row.id.slice(0, 8)}
          </option>)}
        </select>
      </label>}
    {detail && <CaseComparison key={detail.id + ':' + detail.revision} detail={detail} duplicates={duplicates} busy={busy} view={view} />}
    {children}
  </div>;
}

function CaseComparison({ detail, duplicates, busy, view }: {
  detail: FoodCaseDetail; duplicates: boolean; busy: boolean;
  view: (operation: () => Promise<FoodCaseDetail>) => Promise<void>;
}) {
  const t = useTranslations('foodStudio');
  const format = useFormatter();
  const extraction = useTranslations('extraction');
  const [note, setNote] = useState('');
  const [field, setField] = useState<FoodField>('name');
  const [decision, setDecision] = useState<FoodFact['decision']>('verified');
  const [value, setValue] = useState(asText(detail.facts.find((fact) => fact.field === 'name')?.value));
  const [fieldSource, setFieldSource] = useState('');
  const [source, setSource] = useState<{ id: string; observedCaseId?: string; label: string }>();
  const [relation, setRelation] = useState<FoodSourceRelation>('same_place');
  const [original, setOriginal] = useState<string>();
  const [inputError, setInputError] = useState('');
  const pending = detail.status === ContentStatus.Pending && !detail.placePublished;
  const canDecide = !busy && note.trim().length >= 3;
  const requiredReady = foodRequiredFields.every((key) => !detail.missingFields.includes(key));
  const guard = { revision: detail.revision, note };
  const date = (timestamp: string) => format.dateTime(new Date(timestamp), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const submitField = (event: FormEvent) => {
    event.preventDefault();
    setInputError('');
    let parsed: FoodFactValue | undefined;
    try { if (decision === 'verified') parsed = formats[field] ? JSON.parse(value) as FoodFactValue : value; }
    catch { setInputError(t('invalidJson')); return; }
    void view(() => verification.field(detail.id, { ...guard, field, decision, value: parsed, sourceId: decision === 'verified' ? fieldSource : undefined }));
  };
  return <>
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold">{detail.name ?? (detail.suggestedName ? extraction('dishNameSuggestion', { name: detail.suggestedName }) : t('unknown'))}</h2>
          <p className="text-sm text-muted">{detail.address ?? t('unknown')}</p>
        </div>
        <ReviewStatusLabel status={detail.status} />
      </div>
      <p className="text-xs text-muted">{t('completeness', { count: detail.completeness })} · {t('relevance')} {detail.localRelevance.score ?? t('unknown')}</p>
      {detail.localRelevance.reasons.length > 0 && <p className="text-xs">{detail.localRelevance.reasons.map((field) => t('field.' + field)).join(' · ')}</p>}
      <p className="text-xs">{t('missing')} {detail.missingFields.map((key) => t('field.' + key)).join(' · ') || t('none')}</p>
      <p className="text-xs">{t('conflicting')} {detail.conflictingFields.map((key) => t('field.' + key)).join(' · ') || t('none')}</p>
      {detail.matchedPlaceId && <p className="text-xs">{t('linkedCanonical')} <Link className="text-primary underline" href={'/admin/data-studio/places/' + detail.matchedPlaceId}>{detail.matchedPlaceId}</Link></p>}
      {detail.placeId && <Link className="text-xs font-semibold text-primary" href="/admin/data-studio/publication">{t('publication')}</Link>}
    </section>
    {(pending || (detail.status !== ContentStatus.Hidden && !detail.placePublished)) && <label className="block text-sm font-semibold">{t('decisionNote')}
      <textarea className={inputClass} value={note} onChange={(event) => setNote(event.target.value)} maxLength={600} rows={2} />
    </label>}
    <section className={panel}>
      <h3 className="font-semibold">{t('matches')}</h3>
      {!detail.matches.length && <p className="text-xs text-muted">{t('noMatches')}</p>}
      {detail.matches.map((match) => <article key={match.kind + match.id} className="grid gap-2 rounded-xl border border-line p-3 text-xs sm:grid-cols-2">
        <div><strong>{detail.name ?? t('unknown')}</strong><p>{detail.address ?? t('unknown')}</p></div>
        <div className="break-words">
          <strong>{match.name}</strong><p>{match.address ?? t('unknown')} {match.district && '· ' + match.district}</p>
          <p className="text-muted">{t('match.' + match.comparison)} {match.distanceMeters != null && '· ' + t('distance', { count: match.distanceMeters })}</p>
          {match.signals.length > 0 && <p className="text-muted">{match.signals.map((signal) => t('signal.' + signal)).join(' · ')}</p>}
          {match.relation && <p>{t('relation.' + match.relation)}</p>}
          {match.placeDecision && <p>{t(match.placeDecision)}</p>}
          {pending && match.kind === 'submission' && match.sourceId && <Button size="sm" variant="outline" onClick={() =>
            setSource({ id: match.sourceId!, observedCaseId: match.id, label: match.name })}>{t('chooseComparison')}</Button>}
          {pending && match.kind === 'place' && <div className="mt-2 flex flex-wrap gap-2">
            {match.comparison === 'strong' && requiredReady && <Button size="sm" variant="outline" disabled={!canDecide} onClick={() =>
              void view(() => verification.placeMatch(detail.id, { ...guard, placeId: match.id, decision: 'attach' }))}>{t('attach')}</Button>}
            <Button size="sm" variant="outline" disabled={!canDecide} onClick={() =>
              void view(() => verification.placeMatch(detail.id, { ...guard, placeId: match.id, decision: 'distinct' }))}>{t('distinct')}</Button>
          </div>}
        </div>
      </article>)}
    </section>
    {pending && <section className={panel}>
      <SourcePicker onSelect={(item) => setSource({ id: item.id, label: item.title ?? item.canonicalUrl ?? item.id })} />
      {source && <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-44 flex-1 break-all text-xs">{source.label}
          <select className={inputClass} value={relation} onChange={(event) => setRelation(event.target.value as FoodSourceRelation)}>
            {foodSourceRelations.map((item) => <option key={item} value={item}>{t('relation.' + item)}</option>)}
          </select>
        </label>
        <Button size="sm" variant="primary" disabled={!canDecide} onClick={() =>
          void view(() => verification.source(detail.id, { ...guard, sourceId: source.id, observedCaseId: source.observedCaseId, relation }))}>{t('saveRelation')}</Button>
      </div>}
    </section>}
    <section className={panel}>
      <h3 className="font-semibold">{t('sources')}</h3>
      {!detail.sources.length && <p className="text-xs text-muted">{t('noSources')}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {detail.sources.map((item) => <article key={item.id} className="min-w-0 space-y-2 rounded-xl bg-cream p-3 text-xs">
          <p className="font-bold">{item.platform} · {t('relation.' + item.relation)}</p>
          <p className="break-words">{item.available ? item.title ?? item.url ?? item.id : t('sourceUnavailable')}</p>
          <p className="text-muted">{t('collectedAt')} {date(item.collectedAt)} {item.publishedAt && '· ' + t('sourcePublishedAt') + ' ' + date(item.publishedAt)}</p>
          {item.available && <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setOriginal(item.id)}>{t('original')}</Button>
            {item.url && <a className="self-center text-primary underline" href={item.url} target="_blank" rel="noreferrer">{t('openUrl')}</a>}
            {pending && <Button size="sm" variant="outline" onClick={() =>
              setSource({ id: item.id, observedCaseId: item.observedCaseId ?? undefined, label: item.title ?? item.id })}>{t('chooseComparison')}</Button>}
          </div>}
          {Object.keys(item.claims).length > 0 && <dl className="space-y-1">
            {foodFields.map((key) => item.claims[key] ? <div key={key} className="break-words"><dt className="inline font-semibold">{t('field.' + key)} </dt><dd className="inline">{item.claims[key]}</dd></div> : null)}
          </dl>}
          {!!item.evidence.length && <ul className="space-y-1">
            {item.evidence.map((evidence, index) => <li key={index} className="break-words border-l-2 border-primary/30 pl-2"><strong>{t.has('field.' + evidence.field) ? t('field.' + evidence.field) : evidence.field}</strong> · {evidence.excerpt} <span className="text-muted">({evidence.segment === 'menuImage' ? extraction('segment.menuImage') : evidence.kind})</span></li>)}
          </ul>}
        </article>)}
      </div>
    </section>
    {!duplicates && <section className={panel}>
      <h3 className="font-semibold">{t('fields')}</h3>
      {!!detail.facts.length && <dl className="grid gap-2 sm:grid-cols-2">
        {detail.facts.map((fact) => <div key={fact.field} className="break-words rounded-xl bg-cream p-3 text-xs">
          <dt className="font-semibold">{t('field.' + fact.field)} · {t('fieldDecision.' + (fact.decision === 'verified' && !fact.available ? 'unknown' : fact.decision))}</dt>
          <dd>{asText(fact.value) || t('unknown')}{fact.note && <p className="mt-1 text-muted">{fact.note}</p>}</dd>
        </div>)}
      </dl>}
      {pending && <form onSubmit={submitField} className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold">{t('fieldLabel')}
          <select className={inputClass} value={field} onChange={(event) => {
            const next = event.target.value as FoodField;
            const existing = detail.facts.find((fact) => fact.field === next);
            setField(next); setValue(asText(existing?.value)); setFieldSource(existing?.sourceId ?? '');
          }}>{foodFields.map((key) => <option key={key} value={key}>{t('field.' + key)}</option>)}</select>
        </label>
        <label className="text-xs font-semibold">{t('fieldDecisionLabel')}
          <select className={inputClass} value={decision} onChange={(event) => setDecision(event.target.value as FoodFact['decision'])}>
            {(['verified', 'disputed', 'unknown'] as const).map((item) => <option key={item} value={item}>{t('fieldDecision.' + item)}</option>)}
          </select>
        </label>
        {decision === 'verified' && <>
          <label className="text-xs font-semibold">{t('value')}
            {field === 'businessStatus' ?
              <select className={inputClass} value={value} onChange={(event) => setValue(event.target.value)} required>
                <option value="">{t('unknown')}</option>
                {(['open','temporarily_closed','permanently_closed'] as const).map((status) => <option key={status} value={status}>{t('business.' + status)}</option>)}
              </select> :
              <textarea className={inputClass} value={value} placeholder={formats[field] ?? (field === 'category' ? 'mi-quang' : undefined)} onChange={(event) => setValue(event.target.value)} required />}
          </label>
          <label className="text-xs font-semibold">{t('sources')}
            <select className={inputClass} value={fieldSource} onChange={(event) => setFieldSource(event.target.value)} required>
              <option value="">{t('chooseSource')}</option>
              {detail.sources.filter((item) => item.available && item.relation === 'same_place').map((item) =>
                <option key={item.id} value={item.id}>{item.title ?? item.url ?? item.id}</option>)}
            </select>
          </label>
        </>}
        {inputError && <p role="alert" className="text-xs text-primary">{inputError}</p>}
        <div className="sm:col-span-2"><Button type="submit" size="sm" variant="primary" disabled={!canDecide}>{t('saveField')}</Button></div>
      </form>}
      {!detail.placePublished && detail.status !== ContentStatus.Hidden && <div className="flex flex-wrap gap-2">
        {pending && <Button size="sm" variant="primary" disabled={!canDecide || !requiredReady} onClick={() =>
          void view(() => verification.decision(detail.id, { ...guard, decision: 'approve' }))}>{t('approve')}</Button>}
        {!pending && <Button size="sm" variant="outline" disabled={!canDecide} onClick={() =>
          void view(() => verification.decision(detail.id, { ...guard, decision: 'return' }))}>{t('return')}</Button>}
        {pending && <Button size="sm" variant="outline" disabled={!canDecide} onClick={() =>
          void view(() => verification.decision(detail.id, { ...guard, decision: 'reject' }))}>{t('reject')}</Button>}
      </div>}
    </section>}
    <section className={panel}>
      <h3 className="font-semibold">{t('timeline')}</h3>
      {!detail.timeline.length && <p className="text-xs text-muted">{t('none')}</p>}
      <ul className="space-y-2 text-xs">
        {detail.timeline.map((entry, index) => <li key={entry.at + index} className="break-words border-l-2 border-primary/30 pl-2">{date(entry.at)} · {entry.action}{entry.details.sourceId && ' · ' + entry.details.sourceId.slice(0,8)}{entry.details.placeId && ' · ' + entry.details.placeId.slice(0,8)}{entry.note && ' · ' + entry.note}</li>)}
      </ul>
    </section>
    {original && <SourceDetail api={collector} id={original} onClose={() => setOriginal(undefined)} onChanged={() => void view(() => verification.detail(detail.id))} />}
  </>;
}
