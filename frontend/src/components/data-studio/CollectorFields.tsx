import { cloneElement, useId, type ReactElement } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { sourcePermissions, type SourceRights } from '@locavia/shared';
import { ApiError } from '@/lib/api/client';

export const inputClass = 'mt-1 block w-full min-w-0 rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
export const sectionClass = 'min-w-0 space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5';
export const permissionDecisions = ['unknown', 'allowed', 'restricted'] as const;
export const emptyRights: SourceRights = { reference: 'unknown', storage: 'unknown', ai: 'unknown', publication: 'unknown' };

export function CollectorField({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-ink">{label}</label>
      {cloneElement(children, { id })}
    </div>
  );
}

export function RightsFields({ rights, update }: { rights: SourceRights; update: (value: SourceRights) => void }) {
  const t = useTranslations('collector');
  return (
    <fieldset className="space-y-3 border-t border-line pt-3">
      <legend className="pr-2 text-sm font-bold">{t('rights')}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {sourcePermissions.map((key) => (
          <CollectorField key={key} label={t('permissions.' + key)}>
            <select className={inputClass} name={key} value={rights[key]}
              onChange={(event) => update({ ...rights, [key]: event.target.value })}>
              {permissionDecisions.map((choice) => <option key={choice} value={choice}>{t('decisions.' + choice)}</option>)}
            </select>
          </CollectorField>
        ))}
        <CollectorField label={t('retention')}>
          <input className={inputClass} name="retention" type="date" value={rights.retentionUntil?.slice(0, 10) ?? ''}
            onChange={(event) => update({ ...rights, retentionUntil: event.target.value ? event.target.value + 'T23:59:59+07:00' : undefined })} />
        </CollectorField>
      </div>
    </fieldset>
  );
}

export function useCollectorFormat() {
  const locale = useLocale() === 'vi' ? 'vi-VN' : 'en-GB';
  return {
    date: (value: string) => new Intl.DateTimeFormat(locale, {
      dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(value)),
    number: (value: number) => new Intl.NumberFormat(locale).format(value),
  };
}

export function useExtractionError() {
  const t = useTranslations('extraction');
  return (error: unknown) => {
    const code = error instanceof ApiError ? error.code : typeof error === 'string' ? error : null;
    return code && t.has('errors.' + code) ? t('errors.' + code) : t('errors.AI_PROCESSING_FAILED');
  };
}

export function useCollectorError() {
  const t = useTranslations('collector');
  return (error: unknown) => {
    if (error instanceof ApiError && error.code && t.has('errors.' + error.code)) return t('errors.' + error.code);
    if (error instanceof ApiError && error.status === 400) return t('errors.VALIDATION');
    if (error instanceof ApiError && error.status === 403) return t('errors.FORBIDDEN');
    return t('errors.REQUEST_FAILED');
  };
}
