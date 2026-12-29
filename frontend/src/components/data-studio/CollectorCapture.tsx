import { useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { relevanceDimensions, type CollectionPreview, type DiscoveryKeyword } from '@locavia/shared';
import { Button } from '@/components/ui/button';
import type { BatchInput, CollectorApi } from '@/lib/api/collector';
import { CollectorField, emptyRights, inputClass, RightsFields, sectionClass, useCollectorError, useCollectorFormat } from './CollectorFields';

const modes = ['facebook', 'tiktok', 'website', 'rss', 'manual', 'bulk'] as const;
type Mode = (typeof modes)[number];
export interface CaptureTarget { url: string; mode: Mode; manual?: boolean }

export function CollectorCapture({ api, keywords, selectedKeyword, onKeyword, onChanged, target }: {
  api: CollectorApi; keywords: DiscoveryKeyword[]; selectedKeyword: string; onKeyword: (id: string) => void;
  onChanged: () => void; target?: CaptureTarget;
}) {
  const t = useTranslations('collector');
  const format = useCollectorFormat();
  const errorText = useCollectorError();
  const manualForm = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<Mode>(target?.mode ?? 'facebook');
  const [manualOverride, setManualOverride] = useState(target?.manual ?? !!target);
  const [url, setUrl] = useState(target?.url ?? '');
  const [automatic, setAutomatic] = useState(true);
  const [rights, setRights] = useState(emptyRights);
  const [preview, setPreview] = useState<{ input: BatchInput; result: CollectionPreview }>();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const manual = manualOverride || mode === 'facebook' || mode === 'tiktok' || mode === 'manual';
  const keywordIds = selectedKeyword ? [selectedKeyword] : [];

  function changeMode(value: Mode) {
    setMode(value);
    setManualOverride(false);
    setPreview(undefined);
    setFeedback(undefined);
  }

  function input(): BatchInput {
    return { urls: url, rights, keywordIds, rss: mode === 'rss', automatic };
  }

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setFeedback(undefined);
    try { await action(); } catch (error) { setFeedback({ message: errorText(error), error: true }); }
    finally { setBusy(false); }
  }

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? '').trim() || undefined;
    const list = (key: string) => text(key)?.split(/[;,\n]/).map((value) => value.trim()).filter(Boolean);
    const date = text('publishedAt');
    void perform(async () => {
      await api.manual({
        url: url || undefined, rss: mode === 'rss', title: text('title'), rawText: text('body'),
        transcript: text('transcript'), notes: text('notes'), pageReference: text('pageReference'),
        placeNames: list('placeNames'), dishes: list('dishes'), priceNotes: text('priceNotes'), hashtags: list('hashtags'),
        publishedAt: date ? date + 'T00:00:00+07:00' : undefined, rights, keywordIds,
        evidence: Object.fromEntries(relevanceDimensions.map((key) => [key, text(key)])),
      });
      manualForm.current?.reset();
      setUrl('');
      setFeedback({ message: t('sourceSaved') });
      onChanged();
    });
  }

  const current = preview && JSON.stringify(preview.input) === JSON.stringify(input()) ? preview.result : undefined;

  return (
    <section id="capture" className={sectionClass + ' scroll-mt-20'} aria-labelledby="capture-heading">
      <h2 id="capture-heading" className="text-lg font-bold">{t('quick')}</h2>
      <div className="flex flex-wrap gap-2" aria-label={t('quick')}>
        {modes.map((value) => (
          <Button key={value} size="sm" type="button" variant={mode === value ? 'primary' : 'outline'}
            aria-pressed={mode === value} disabled={busy} onClick={() => changeMode(value)}>
            {value === 'bulk' ? t('bulk') : t('platforms.' + value)}
          </Button>
        ))}
      </div>

      <form ref={manualForm} className="space-y-4" onSubmit={manual ? submitManual : (event) => {
        event.preventDefault();
        const payload = input();
        void perform(async () => { setPreview({ input: payload, result: await api.preview(payload) }); });
      }}>
        {mode === 'bulk' && !manual
          ? <CollectorField label={t('urls')}>
              <textarea className={inputClass} name="urls" rows={5} required maxLength={62000} spellCheck={false} value={url}
                onChange={(event) => setUrl(event.target.value)} />
            </CollectorField>
          : <CollectorField label={t('url')}>
              <input className={inputClass} name="url" type="url" inputMode="url" autoComplete="off" spellCheck={false}
                placeholder="https://…" required={mode !== 'manual'} maxLength={2048} value={url} onChange={(event) => setUrl(event.target.value)} />
            </CollectorField>}
        <CollectorField label={t('keyword')}>
          <select className={inputClass} name="keyword" value={selectedKeyword} onChange={(event) => onKeyword(event.target.value)}>
            <option value="">{t('none')}</option>
            {keywords.filter((item) => item.active).map((keyword) => <option key={keyword.id} value={keyword.id}>{keyword.text}</option>)}
          </select>
        </CollectorField>

        {manual ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {(['title', 'pageReference', 'placeNames', 'dishes', 'priceNotes', 'hashtags', 'publishedAt'] as const).map((key) => (
                <CollectorField key={key} label={t('fields.' + key)}>
                  <input className={inputClass} name={key} type={key === 'publishedAt' ? 'date' : 'text'} autoComplete="off"
                    maxLength={key === 'title' ? 250 : key === 'pageReference' ? 300 : 1000} />
                </CollectorField>
              ))}
            </div>
            {(['body', 'transcript', 'notes'] as const).map((key) => (
              <CollectorField key={key} label={t('fields.' + key)}>
                <textarea className={inputClass} name={key} rows={key === 'body' ? 5 : 3} maxLength={key === 'notes' ? 4000 : 20000} />
              </CollectorField>
            ))}
            <details className="rounded-xl border border-line p-3">
              <summary className="cursor-pointer text-sm font-semibold">{t('evidence')}</summary>
              <p className="my-2 text-xs text-muted">{t('evidenceHint')}</p>
              <div className="grid gap-3 sm:grid-cols-2">{relevanceDimensions.map((key) => (
                <CollectorField key={key} label={t('dimensions.' + key)}>
                  <textarea className={inputClass} name={key} rows={2} maxLength={600} />
                </CollectorField>
              ))}</div>
            </details>
          </>
        ) : (
          <label className="flex gap-2 text-sm">
            <input type="checkbox" name="automatic" checked={automatic} onChange={(event) => setAutomatic(event.target.checked)} />
            {t('automatic')}
          </label>
        )}
        <RightsFields rights={rights} update={setRights} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" size="sm" disabled={busy}>{busy ? t('working') : manual ? t('saveSource') : t('preview')}</Button>
          {manual && mode !== 'manual' && <Button type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => {
              const payload = { ...input(), automatic: false, rss: false };
              setAutomatic(false);
              setMode('bulk');
              setManualOverride(false);
              setPreview(undefined);
              if (url) void perform(async () => { setPreview({ input: payload, result: await api.preview(payload) }); });
            }}>{t('referenceOnly')}</Button>}
        </div>
      </form>

      {current && (
        <div className="space-y-3 rounded-xl border border-line bg-cream/30 p-4">
          <h3 className="text-sm font-bold">{t('preview')}</h3>
          <p className="text-xs text-muted">{t('previewCounts', {
            total: format.number(current.total), valid: format.number(current.valid), invalid: format.number(current.invalid),
            duplicate: format.number(current.duplicate), manual: format.number(current.manual), automatic: format.number(current.automatic),
          })}</p>
          <ul className="divide-y divide-line text-xs">
            {current.rows.map((row) => (
              <li key={row.line} className="grid gap-1 py-2 sm:grid-cols-[1fr_auto]">
                <span className="break-all">{row.canonicalUrl ?? row.input}</span>
                <span className="font-semibold">{row.platform ? t('platforms.' + row.platform) + ' · ' : ''}{t('dispositions.' + row.disposition)}</span>
              </li>
            ))}
          </ul>
          <Button type="button" variant="primary" size="sm" disabled={busy || !current.valid || rights.reference !== 'allowed'}
            onClick={() => void perform(async () => {
              const jobs = await api.confirm(input(), current.token);
              setPreview(undefined);
              setFeedback({ message: t('confirmed', { count: format.number(jobs.length) }) });
              onChanged();
            })}
          >{t('confirm')}</Button>
        </div>
      )}
      <div aria-live="polite" className={feedback?.error ? 'text-sm text-primary' : 'text-sm text-leaf-deep'}>{feedback?.message}</div>
    </section>
  );
}
