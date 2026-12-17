'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { sourcePlatforms, type ExtractionCapabilities, type ExtractionJob, type FoodExtractionResult, type RawCollection, type SourcePlatform } from '@locavia/shared';
import { Button } from '@/components/ui/button';
import type { CollectorApi } from '@/lib/api/collector';
import { extractionApi } from '@/lib/api/extraction';
import { CollectorField, inputClass, sectionClass, useCollectorFormat, useExtractionError } from './CollectorFields';
import { ExtractionResults } from './ExtractionResults';
import { IntakeWorkspace } from './IntakeWorkspace';

export function SmartCollector({ collector, onCollected, onWebsite, sourceFocus }: {
  collector: CollectorApi; onCollected: () => void; onWebsite: () => void;
  sourceFocus?: string;
}) {
  const t = useTranslations('extraction');
  const common = useTranslations('collector');
  const format = useCollectorFormat();
  const explain = useExtractionError();
  const [cap, setCap] = useState<ExtractionCapabilities>();
  const [mode, setMode] = useState<'existing' | 'paste'>('existing');
  const [sources, setSources] = useState<RawCollection[]>([]);
  const [source, setSource] = useState<RawCollection>();
  const [jobs, setJobs] = useState<ExtractionJob[]>([]);
  const [result, setResult] = useState<FoodExtractionResult>();
  const [stage, setStage] = useState<'prepare' | 'process' | 'refresh'>();
  const [error, setError] = useState<unknown>();
  const [platform, setPlatform] = useState<SourcePlatform>('manual');
  const [pasteText, setPasteText] = useState(false);
  const [body, setBody] = useState('');
  const [areaHint, setAreaHint] = useState('Đà Nẵng');
  const [image, setImage] = useState<File>();
  const [imageAllowed, setImageAllowed] = useState(false);

  useEffect(() => {
    let active = true;
    void extractionApi.capabilities().then((value) => { if (active) setCap(value); }).catch((failure) => { if (active) setError(failure); });
    void collector.sources(new URLSearchParams({ aiReady: 'true' })).then((value) => {
      if (active) setSources(value.items);
    }).catch((failure) => { if (active) setError(failure); });
    return () => { active = false; };
  }, [collector]);

  useEffect(() => {
    const initialPlatform = new URLSearchParams(window.location.search).get('platform');
    if (initialPlatform === 'tiktok' || initialPlatform === 'website' || initialPlatform === 'rss') {
      setPlatform(initialPlatform);
      setMode('paste');
    }
  }, []);

  useEffect(() => {
    if (!sourceFocus) return;
    let active = true;
    void collector.source(sourceFocus).then((value) => {
      if (active) { setMode('existing'); setSource(value); setResult(undefined); setImage(undefined); setImageAllowed(false); }
    }).catch((failure) => { if (active) setError(failure); });
    return () => { active = false; };
  }, [collector, sourceFocus]);

  const sourceId = source?.id;
  const ready = source?.aiReady;
  useEffect(() => {
    setJobs([]);
    if (!sourceId || !ready) return;
    let active = true;
    void extractionApi.history(sourceId).then((value) => { if (active) setJobs(value); })
      .catch((failure) => { if (active) setError(failure); });
    return () => { active = false; };
  }, [sourceId, ready]);

  async function execute(next: () => Promise<FoodExtractionResult>, phase: typeof stage) {
    setError(undefined);
    setStage(phase);
    try {
      const value = await next();
      setResult(value);
      setJobs((current) => [value, ...current.filter((job) => job.id !== value.id)]);
    } catch (failure) { setError(failure); }
    finally { setStage(undefined); }
  }

  const intakeKind = platform === 'tiktok' ? 'tiktok'
    : platform === 'website' || platform === 'rss' ? 'discovery' : undefined;
  const activeIntake = mode === 'paste' && (intakeKind === 'tiktok' || !pasteText) ? intakeKind : undefined;
  const tooLong = !!cap && body.length > cap.maxInputChars;
  const usableImage = mode === 'existing' && !!cap?.image && source?.rights.reference === 'allowed';
  const imageTooLarge = image && cap?.maxImageBytes && image.size > cap.maxImageBytes;
  const disabledReason = !cap?.configured ? t('unconfigured')
    : mode === 'existing' && !source?.aiReady ? t('pickAllowed')
    : mode === 'existing' && image && !usableImage ? t('errors.AI_IMAGE_PERMISSION_REQUIRED')
    : mode === 'existing' && imageTooLarge ? t('errors.AI_IMAGE_INVALID')
    : mode === 'existing' && image && !imageAllowed ? t('confirmImage')
    : mode === 'paste' && !body.trim() ? t('needsText')
    : mode === 'paste' && tooLong ? t('errors.AI_INPUT_TOO_LARGE')
    : result?.status === 'processing' ? t('processing') : '';

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeIntake || disabledReason || stage) return;
    if (mode === 'paste' && !window.confirm(t('confirmSend'))) return;
    const url = String(new FormData(event.currentTarget).get('url') ?? '').trim() || undefined;
    const area = mode === 'paste' ? areaHint.trim() || undefined : undefined;
    void execute(async () => {
      let selected = source;
      if (mode === 'paste') {
        selected = await collector.manual({
          platform, url, rawText: body.trim(), keywordIds: [], evidence: {},
          rights: { reference: url ? 'allowed' : 'unknown', storage: 'allowed', ai: 'allowed', publication: 'unknown' },
        });
        setSources((current) => [selected!, ...current.filter((item) => item.id !== selected!.id)]);
        setSource(selected);
        setMode('existing');
        onCollected();
      }
      setStage('process');
      return mode === 'existing' && image ? extractionApi.image(selected!.id,image,area) : extractionApi.start(selected!.id, area);
    }, 'prepare');
  }

  return (
    <section id="smart-collector" className={sectionClass} aria-labelledby="smart-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="smart-heading" className="text-lg font-bold">{t('title')}</h2>
          {!activeIntake && <p className="text-sm text-muted">{cap ? cap.configured ? t('ready') : t('unconfigured') : t('loading')}</p>}
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onWebsite}>{t('website')}</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={mode === 'existing' ? 'primary' : 'outline'} aria-pressed={mode === 'existing'}
          disabled={!!stage} onClick={() => { setMode('existing'); setError(undefined); }}>{t('existing')}</Button>
        <Button type="button" size="sm" variant={mode === 'paste' ? 'primary' : 'outline'} aria-pressed={mode === 'paste'}
          disabled={!!stage} onClick={() => { setMode('paste'); setImage(undefined); setImageAllowed(false); setResult(undefined); setError(undefined); }}>{t('newSource')}</Button>
      </div>
      {mode === 'paste' && <div className="space-y-3">
        <div className="max-w-sm">
          <CollectorField label={t('platform')}>
            <select className={inputClass} name="platform" value={platform} disabled={!!stage} onChange={(event) => {
              setPlatform(event.target.value as SourcePlatform);
              setPasteText(false);
              setResult(undefined);
              setError(undefined);
            }}>
              {sourcePlatforms.map((key) => <option key={key} value={key}>{common('platforms.' + key)}</option>)}
            </select>
          </CollectorField>
        </div>
        {intakeKind === 'discovery' && <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={!pasteText ? 'primary' : 'outline'} aria-pressed={!pasteText}
            disabled={!!stage} onClick={() => setPasteText(false)}>
            {t('autoDiscovery')}
          </Button>
          <Button type="button" size="sm" variant={pasteText ? 'primary' : 'outline'} aria-pressed={pasteText}
            disabled={!!stage} onClick={() => setPasteText(true)}>
            {t('paste')}
          </Button>
        </div>}
      </div>}
      {activeIntake && <IntakeWorkspace key={activeIntake} kind={activeIntake} />}
      <div className={activeIntake ? 'hidden' : 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'}>
        <div className="min-w-0 space-y-4">
          <form className="space-y-3" onSubmit={start}>
            <fieldset className="space-y-3" disabled={!!stage}>
              {mode === 'existing' ? (
                <CollectorField label={t('source')}>
                  <select className={inputClass} name="source" value={source?.id ?? ''} onChange={(event) => {
                    setSource(sources.find((item) => item.id === event.target.value));
                    setImage(undefined); setImageAllowed(false); setResult(undefined); setError(undefined);
                  }}>
                    <option value="">{t('pickAllowed')}</option>
                    {source && !sources.some((item) => item.id === source.id) &&
                      <option value={source.id}>{source.title ?? source.canonicalUrl ?? source.id}</option>}
                    {sources.map((item) => <option value={item.id} key={item.id}>
                      {common('platforms.' + item.platform)} · {item.title ?? item.canonicalUrl ?? item.cleanedText?.slice(0, 70) ?? item.id}
                    </option>)}
                  </select>
                </CollectorField>
              ) : (
                <>
                  <CollectorField label={common('url')}><input className={inputClass} name="url" type="url" maxLength={2048} /></CollectorField>
                  <CollectorField label={t('areaHint')}>
                    <input className={inputClass} name="area" value={areaHint} maxLength={120}
                      placeholder={t('areaHintPlaceholder')} onChange={(event) => setAreaHint(event.target.value)} />
                  </CollectorField>
                  <CollectorField label={t('sourceText')}>
                    <textarea className={inputClass} name="sourceText" rows={4} maxLength={20000} value={body}
                      placeholder={t('sourceTextPlaceholder')} onChange={(event) => setBody(event.target.value)} />
                  </CollectorField>
                </>
              )}
              {usableImage ? <>
                <CollectorField label={t('menuImage')}><input key={sourceId} type="file" className={inputClass}
                  accept="image/png,image/jpeg" onChange={(event) => {
                    setImage(event.target.files?.[0]); setImageAllowed(false);
                  }} /></CollectorField>
                <p className="text-xs text-muted">{t('imageHint')}</p>
                {image && <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={imageAllowed} onChange={(event) => setImageAllowed(event.target.checked)} />
                  {t('confirmImage')}
                </label>}
              </> : mode === 'existing' && <p className="text-xs text-muted">
                {t(cap?.image ? 'imageNeedsReference' : 'imagesUnavailable')}
              </p>}
              <Button type="submit" variant="primary" size="sm" disabled={!!disabledReason || !!stage}>
                <Sparkles className="size-4" aria-hidden="true" />{t('analyze')}
              </Button>
              {disabledReason && <p className="text-xs text-muted">{disabledReason}</p>}
            </fieldset>
          </form>

          {mode === 'existing' && source?.aiReady && (
            <details className="rounded-xl border border-line p-3 text-sm">
              <summary className="cursor-pointer font-semibold">{t('source')}</summary>
              {source.canonicalUrl && <a href={source.canonicalUrl} target="_blank" rel="noreferrer" className="break-all text-primary underline">{source.canonicalUrl}</a>}
              {[source.cleanedText, source.transcript, source.notes].filter(Boolean).map((value, index) =>
                <p key={index} className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words">{value}</p>)}
            </details>
          )}

          {mode === 'existing' && jobs.length > 0 && <details className="rounded-xl border border-line p-3 text-sm">
            <summary className="cursor-pointer font-semibold">{t('history')}</summary>
            <ul className="mt-2 space-y-2">
              {jobs.map((job) => <li key={job.id}>
                <button type="button" className="text-left text-primary underline" disabled={!!stage}
                  onClick={() => void execute(() => extractionApi.detail(job.id), 'refresh')}>
                  {format.date(job.startedAt)} · {t('status.' + job.status)}
                </button>
              </li>)}
            </ul>
          </details>}
        </div>

        <div className="min-w-0 space-y-3" aria-busy={!!stage}>
          <div aria-live="polite" className="text-sm">
            {stage && <p>{t('stage.' + stage)}</p>}
            {error !== undefined && <p role="alert" className="text-primary">{explain(error)}</p>}
          </div>
          {result?.imageInput && (result.retryable || result.manualRetryable) &&
            !(image && imageAllowed && usableImage && !imageTooLarge) && <p className="text-xs text-muted">{t('errors.AI_IMAGE_REATTACH_REQUIRED')}</p>}
          {!stage && result && <ExtractionResults result={result}
            onRefresh={() => void execute(() => extractionApi.detail(result.id), 'refresh')}
            onReanalyze={cap?.configured ? () => {
              if (window.confirm(t('confirmSend'))) void execute(() => extractionApi.reanalyze(result.id), 'process');
            } : undefined}
            onRetry={cap?.configured && (!result.imageInput || (image && imageAllowed && usableImage && !imageTooLarge))
              ? () => void execute(() => result.imageInput && image ? extractionApi.retryImage(result.id,image) : extractionApi.retry(result.id), 'process')
              : undefined} />}
        </div>
      </div>
    </section>
  );
}
