'use client';

import { useTranslations } from 'next-intl';
import type { FoodExtractionResult } from '@locavia/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { useCollectorFormat, useExtractionError } from './CollectorFields';

export function ExtractionResults({ result, onRefresh, onRetry, onReanalyze }: {
  result: FoodExtractionResult;
  onRefresh: () => void; onRetry?: () => void; onReanalyze?: () => void;
}) {
  const t = useTranslations('extraction');
  const format = useCollectorFormat();
  const explain = useExtractionError();
  const reviewId = result.candidates.length === 1 ? result.candidates[0].submissionId : null;
  const reviewHref = '/admin/data-studio/review' + (reviewId ? '?case=' + reviewId : '');

  return (
    <div className="space-y-3 rounded-xl bg-cream/40 p-3">
      <div>
        <h3 className="font-bold">{t('results')}</h3>
        <p className="text-sm">{t('status.' + result.status)} · {t('candidateCount', { count: format.number(result.candidateCount) })}</p>
        {result.status === 'insufficient' && <p className="mt-1 text-xs text-muted">{t('insufficientHint')}</p>}
        {result.usage && <p className="text-xs text-muted">{t('tokens', {
          input: format.number(result.usage.inputTokens), output: format.number(result.usage.outputTokens),
        })}</p>}
        {result.status === 'failed' && <p className="text-xs text-muted">{t('lastAttempt', {
          count: format.number(result.attempts), time: format.date(result.startedAt),
        })}</p>}
        {result.errorCode && <p role="alert" className="text-sm text-primary">{explain(result.errorCode)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {result.status === 'completed' && result.candidateCount > 0 &&
          <Link className={buttonVariants({ variant: 'primary', size: 'sm' })} href={reviewHref}>{t('review')}</Link>}
        <Button type="button" size="sm" variant="outline" onClick={onRefresh}>{t('checkStatus')}</Button>
        {onRetry && (result.retryable || result.manualRetryable) &&
          <Button type="button" size="sm" variant="primary" onClick={onRetry}>
            {t(result.errorCode === 'AI_PROVIDER_QUOTA_ZERO' ? 'retryAfterQuotaRecovery' : 'retry')}
          </Button>}
        {onReanalyze && result.canReanalyze &&
          <Button type="button" size="sm" variant="primary" onClick={onReanalyze}>{t('reanalyze')}</Button>}
      </div>
    </div>
  );
}
