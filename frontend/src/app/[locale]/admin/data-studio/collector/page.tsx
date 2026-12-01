'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CollectionJob, CollectorProvider, DiscoveryKeyword } from '@locavia/shared';
import { Button } from '@/components/ui/button';
import { DataStudioPageHeader } from '@/components/data-studio/StudioPrimitives';
import { CollectorCapture, type CaptureTarget } from '@/components/data-studio/CollectorCapture';
import { CollectorDiscovery, CollectorInbox, CollectorJobs, SourceDetail } from '@/components/data-studio/CollectorWorkspace';
import { CollectorField, inputClass, sectionClass, useCollectorError } from '@/components/data-studio/CollectorFields';
import { collectorApi } from '@/lib/api/collector';
import { ApiRequestError } from '@/lib/api/client';

export default function DataCollectorPage() {
  const t = useTranslations('collector');
  const errorText = useCollectorError();
  const errorRef = useRef(errorText);
  errorRef.current = errorText;
  const [token, setToken] = useState('');
  const api = useMemo(() => collectorApi(token), [token]);
  const [providers, setProviders] = useState<CollectorProvider[]>();
  const [keywords, setKeywords] = useState<DiscoveryKeyword[]>([]);
  const [selectedKeyword, setSelectedKeyword] = useState('');
  const [revision, setRevision] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState<string>();
  const [target, setTarget] = useState<CaptureTarget & { key: number }>();
  const changed = () => setRevision((value) => value + 1);

  useEffect(() => {
    let active = true;
    void api.providers().then((data) => {
      if (active) { setProviders(data); setBlocked(false); setError(''); }
    }).catch((failure) => {
      if (!active) return;
      setProviders(undefined);
      if (failure instanceof ApiRequestError && [401, 403].includes(failure.status)) setBlocked(true);
      setError(errorRef.current(failure));
    });
    return () => { active = false; };
  }, [api]);

  useEffect(() => {
    if (!providers) return;
    let active = true;
    void api.keywords().then((items) => { if (active) setKeywords(items); })
      .catch((failure) => { if (active) setError(errorRef.current(failure)); });
    return () => { active = false; };
  }, [api, providers, revision]);

  function openCapture() { requestAnimationFrame(() => document.getElementById('capture')?.scrollIntoView()); }

  function addContent(job: CollectionJob) {
    setTarget({ url: job.canonicalUrl ?? '', mode: job.platform, key: (target?.key ?? 0) + 1 });
    openCapture();
  }

  return (
    <div className="space-y-6">
      <DataStudioPageHeader breadcrumb={t('quick')} title={t('title')} description={t('description')} />
      {blocked && <form className={sectionClass} onSubmit={(event) => {
        event.preventDefault();
        const value = String(new FormData(event.currentTarget).get('token') ?? '').trim();
        event.currentTarget.reset();
        setError('');
        setToken(value);
      }}>
        <p className="text-sm text-muted">{t('accessHint')}</p>
        <CollectorField label={t('accessKey')}>
          <input className={inputClass} type="password" autoComplete="off" name="token" required minLength={32} maxLength={128} />
        </CollectorField>
        <Button type="submit" size="sm" variant="primary">{t('unlock')}</Button>
      </form>}
      {error && <p role="alert" className="text-sm text-primary">{error}</p>}
      {!providers && !blocked && !error && <p role="status" className="text-sm">{t('working')}</p>}
      {providers && (
        <>
          <nav aria-label={t('title')} className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-primary">
            {['capture', 'discovery', 'jobs', 'inbox', 'providers'].map((id) =>
              <a key={id} className="underline underline-offset-4" href={'#' + id}>{t(id === 'capture' ? 'quick' : id)}</a>)}
          </nav>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <CollectorCapture key={target?.key ?? 0} api={api} keywords={keywords} selectedKeyword={selectedKeyword}
              onKeyword={setSelectedKeyword} onChanged={changed} target={target} />
            <section id="providers" className={sectionClass + ' scroll-mt-20'} aria-labelledby="providers-heading">
              <h2 id="providers-heading" className="text-lg font-bold">{t('providers')}</h2>
              <ul className="divide-y divide-line">
                {providers.map((provider) => (
                  <li key={provider.id} className="space-y-1 py-3">
                    <p className="flex flex-wrap gap-x-2 text-sm font-semibold">
                      {t('platforms.' + provider.id)}
                      <span className="rounded-pill bg-cream px-2 text-xs text-muted">{t('providerStatus.' + provider.status)}</span>
                    </p>
                    <p className="text-xs text-muted">{provider.capabilities.map((item) => t('capabilities.' + item)).join(' · ')}</p>
                    <p className="text-xs text-muted">{t('authorization.' + provider.authorization)}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <CollectorJobs api={api} revision={revision} onChanged={changed} onManual={addContent} onSource={setSource} />
          <CollectorInbox api={api} revision={revision} keywords={keywords} onSource={setSource} />
          <CollectorDiscovery api={api} keywords={keywords} onKeyword={(id) => { setSelectedKeyword(id); openCapture(); }} onChanged={changed} />
        </>
      )}
      {source && <SourceDetail key={source} api={api} id={source} onClose={() => setSource(undefined)} onChanged={changed} />}
    </div>
  );
}
