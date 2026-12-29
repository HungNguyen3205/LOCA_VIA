'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { ApiError } from '@/lib/api/client';
import { TikTokBatchForm } from './TikTokBatchForm';
import { intakeApi, type IntakeCandidate, type IntakeExtractionResult, type IntakeJob, type IntakeJobReference, type IntakeKind, type IntakeOverview, type IntakeRun, type IntakeSettings, type ReviewSummary } from '@/lib/api/intake';

const panel = 'min-w-0 space-y-3 rounded-2xl border border-line bg-card p-4';
const input = 'mt-1 block w-full rounded-xl border border-line bg-card px-3 py-2 text-sm';
const label = 'block text-sm font-medium';
const initialSource = { host: '', basis: '', enabled: true, indexes: [], cloud: false };

type Say = (vi: string, en: string) => string;
const displayError = (error: unknown, say: Say) => error instanceof ApiError ? message(error.code, say) : say('Không hoàn tất thao tác.', 'Could not complete the operation.');

function message(code: string | null, s: Say) {
  const messages: Record<string, string> = {
    READY_FOR_REVIEW: s('Có kết quả kiểm duyệt', 'Review results available'),
    NO_RESTAURANTS: s('Chưa tìm thấy quán có dẫn chứng', 'No venue with supporting evidence'),
    TIKTOK_VIDEO_NEEDED: s('Nội dung đọc được từ link chưa đủ để xác định quán.', 'The content available from the link does not identify the venue.'),
    TIKTOK_METADATA_UNAVAILABLE: s('Chưa đọc được video hoặc mô tả từ link TikTok.', 'The video and description could not be read from the TikTok link.'),
    TIKTOK_TEXT_REQUIRED: s('Tiêu đề hoặc mô tả cần ít nhất 3 ký tự.', 'Enter at least 3 characters of title or description.'),
    TIKTOK_TEXT_UNAVAILABLE: s('Video này không còn chờ bổ sung nội dung.', 'This video no longer accepts additional text.'),
    TIKTOK_URL_INVALID: s('Link TikTok không hợp lệ.', 'Invalid TikTok URL.'),
    TIKTOK_NO_VALID_URL: s('Danh sách chưa có link bài TikTok hợp lệ.', 'The list has no valid TikTok post URLs.'),
    TIKTOK_PHOTOS_UNAVAILABLE: s('Chưa lấy được đủ ảnh của bài TikTok này.', 'The full set of images could not be read from this TikTok post.'),
    TIKTOK_ACCESS_VERIFICATION_REQUIRED: s('TikTok yêu cầu xác minh truy cập. Bài ảnh chưa được gửi tới Gemini.', 'TikTok requires access verification. No images were sent to Gemini.'),
    TIKTOK_VERIFYING_ACCESS: s('Đang chờ bạn xác minh trong cửa sổ TikTok.', 'Waiting for you to verify access in the TikTok window.'),
    TIKTOK_VERIFICATION_UNAVAILABLE: s('Lượt này chưa thể mở cửa sổ xác minh TikTok.', 'The TikTok verification window is unavailable for this run.'),
    TIKTOK_DUPLICATE: s('Video đã có trong lịch sử.', 'Video already in history.'),
    TIKTOK_REJECTED: s('Admin đã loại video.', 'Video rejected by an admin.'),
    TIKTOK_REDIRECT_UNAVAILABLE: s('Link rút gọn không dẫn đến video hợp lệ. Hãy dùng link đầy đủ.', 'Short link did not resolve. Use the full video URL.'),
    TIKTOK_TRANSCRIPT_EMPTY: s('Gemini chưa đọc được tên quán, món hoặc địa chỉ trong video.', 'Gemini found no legible venue details.'),
    TIKTOK_VIDEO_DURATION_LIMIT: s('Video phải dài tối đa 60 giây.', 'Videos must be at most 60 seconds.'),
    TIKTOK_VIDEO_INVALID: s('File MP4 không đọc được. Hãy xuất lại MP4 thường.', 'The MP4 could not be read. Export a standard MP4.'),
    AI_NOT_CONFIGURED: s('Chưa cấu hình nhà cung cấp AI cho thao tác này.', 'AI provider is unconfigured.'),
    AI_PROVIDER_DAILY_QUOTA: s('Gemini đã hết hạn mức ngày.', 'Gemini daily quota reached.'),
    AI_PROVIDER_QUOTA_ZERO: s('Gemini trả hạn mức bằng 0. Kiểm tra project và model Free Tier.', 'Gemini quota is zero. Check the project and Free Tier model.'),
    AI_RATE_LIMITED: s('AI đang giới hạn tần suất.', 'AI provider is rate limiting requests.'),
    AI_TIMEOUT: s('AI phản hồi quá thời gian chờ.', 'AI request timed out.'),
    AI_INVALID_OUTPUT: s('Kết quả AI sai cấu trúc.', 'AI output did not match the expected structure.'),
    AI_UNGROUNDED_OUTPUT: s('Kết quả AI thiếu dẫn chứng khớp nguồn.', 'AI output could not be grounded in the source.'),
    SEARXNG_UNAVAILABLE: s('Không truy cập được SearXNG.', 'SearXNG is unreachable.'),
    OLLAMA_UNAVAILABLE: s('Không truy cập được Ollama.', 'Ollama is unreachable.'),
    OLLAMA_MODEL_UNAVAILABLE: s('Model chưa có trong Ollama.', 'Model is unavailable in Ollama.'),
    DISCOVERY_INDEXED: s('Đã tìm link từ nguồn', 'Source links found'),
    DISCOVERY_DUPLICATE: s('Bài đã được xử lý', 'Article already processed'),
    DISCOVERY_NOT_RELEVANT: s('Bài chưa đủ dấu hiệu về ẩm thực Đà Nẵng', 'Article lacks Da Nang food signals'),
    DISCOVERY_NO_APPROVED_SOURCES: s('Hãy lưu ít nhất một tên miền có quyền xử lý.', 'Save at least one authorized domain.'),
    DISCOVERY_CLOUD_NOT_ALLOWED: s('Nguồn này chưa được phép gửi sang Gemini.', 'Cloud processing is not allowed for this source.'),
    INTAKE_REVIEW_INCOMPLETE: s('Hãy kiểm duyệt hoặc loại các video còn mở.', 'Review or dismiss the remaining videos.'),
    INTAKE_REVIEW_ALREADY_STARTED: s('Kết quả đã vào kiểm duyệt. Mở hồ sơ để tiếp tục.', 'Review has started. Open the review case to continue.'),
    INTAKE_STOPPED: s('Lượt chạy đã dừng.', 'Run stopped.'),
    ROBOTS_DENIED: s('Nguồn không cho bot đọc nội dung.', 'The source disallows crawlers.'),
  };
  return code ? messages[code] ?? code : '';
}

export function IntakeWorkspace({ kind }: { kind: IntakeKind }) {
  const locale = useLocale();
  const s: Say = (vi, en) => locale === 'vi' ? vi : en;
  const date = (value: string) => new Date(value).toLocaleString(locale);
  const [overview, setOverview] = useState<IntakeOverview>();
  const [runId, setRunId] = useState('');
  const [run, setRun] = useState<IntakeRun>();
  const [focusedJob, setFocusedJob] = useState<string>();
  const [videoFormVersion, setVideoFormVersion] = useState(0);
  const [settings, setSettings] = useState<IntakeSettings>();
  const [health, setHealth] = useState<{ ollama: string; searxng: string }>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const value = await intakeApi.overview(kind);
    setOverview(value);
    if (value.settings) {
      const { nextAt: _nextAt, ...config } = value.settings;
      setSettings((current) => current ?? config);
    }
    return value;
  }, [kind]);

  useEffect(() => {
    let ignore = false;
    void load().then((value) => {
      if (ignore) return;
      const requested = kind === 'tiktok' ? new URLSearchParams(window.location.search).get('run') : null;
      if (requested && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requested)) {
        setRunId(requested);
      } else if (value.runs.length) {
        setRunId(value.runs.find((r) => r.state === 'active' || r.state === 'paused')?.id ?? (kind === 'discovery' ? value.runs[0].id : ''));
      }
    }).catch((err) => { if (!ignore) setError(String(err)); });
    return () => { ignore = true; };
  }, [kind, load]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        if (runId) {
          const result = await intakeApi.run(runId);
          if (active && result.kind === kind) setRun(result);
        } else if (kind === 'discovery') {
          await load();
        }
      } catch (err) { if (active) setError(String(err)); }
      finally { if (active) timer = setTimeout(poll, 4000); }
    };
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [kind, load, runId]);

  useEffect(() => {
    if (!focusedJob) return;
    const card = document.getElementById('intake-job-' + focusedJob);
    if (card) { card.scrollIntoView({ block: 'start' }); setFocusedJob(undefined); }
  }, [focusedJob, run?.id]);

  const choose = (id: string) => {
    setError('');
    if (id !== runId) { setRun(undefined); setRunId(id); }
  };
  const openOriginal = (target: IntakeJobReference) => {
    choose(target.runId);
    setFocusedJob(target.id);
  };
  const refresh = async () => { if (runId) setRun(await intakeApi.run(runId)); };
  const perform = async (operation: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await operation(); }
    catch (err) { setError(displayError(err, s)); }
    finally { setBusy(false); }
  };

  const tiktok = kind === 'tiktok';
  const startTikTok = (links: string, titles: string[]) => void perform(async () => {
    const batch = await intakeApi.createTikTok(links, 'Quản trị viên xác nhận quyền lưu và gửi nội dung TikTok tới Gemini.', titles);
    choose(batch.id);
    setNotice([batch.invalid.length ? s('Dòng link bị bỏ qua: ', 'Skipped lines: ') + batch.invalid.join(', ') : '',
      batch.duplicates ? s('Link trùng: ', 'Duplicate links: ') + batch.duplicates : ''].filter(Boolean).join(' · '));
    await load();
  });
  const startDiscovery = () => void perform(async () => {
    choose((await intakeApi.start()).id);
    await load();
  });
  const action = (value: 'pause' | 'resume' | 'stop' | 'close') => void perform(async () => {
    const result = await intakeApi.action(runId, value);
    if (value === 'close') { choose(''); setVideoFormVersion((version) => version + 1); setNotice(''); }
    else setRun(result);
    const latest = await load();
    if (value === 'stop' && latest.settings) {
      const { nextAt: _next, ...config } = latest.settings;
      setSettings(config);
    }
  });
  const jobRows = run?.jobs ?? [];
  const jobs = jobRows.filter((job) => job.kind !== 'discovery-index');
  const reviews = jobs.flatMap((job) => job.reviews);
  const indexJobs = jobRows.filter((job) => job.kind === 'discovery-index');
  const tally = [
    [tiktok ? s('Video', 'Videos') : s('Bài trong hàng đợi', 'Queued articles'), jobs.length],
    [s('Đang chờ', 'Queued'), jobs.filter((job) => job.state === 'queued').length],
    [s('Đang xử lý', 'Processing'), jobs.filter((job) => job.state === 'running').length],
    [s('Chờ duyệt', 'Awaiting review'), reviews.filter((r) => ['PENDING','DRAFT'].includes(r.status)).length],
    [s('Đã duyệt', 'Approved'), reviews.filter((r) => r.status === 'APPROVED').length],
    [s('Đã từ chối', 'Rejected'), reviews.filter((r) => r.status === 'REJECTED').length + jobs.filter((job) => job.result_code === 'TIKTOK_REJECTED').length],
    [s('Lỗi', 'Errors'), jobRows.filter((job) => ['failed','blocked'].includes(job.state)).length],
    ...(!tiktok ? [
      [s('Truy vấn', 'Queries'), indexJobs.filter((job) => job.payload.query).length],
      [s('Link tìm được', 'Links found'), indexJobs.reduce((sum, job) => sum + (job.payload.found ?? 0), 0)],
      [s('Bài đã xử lý', 'Articles processed'), jobs.filter((job) => ['completed','failed','blocked'].includes(job.state)).length],
      [s('Quán có kết quả', 'Venues found'), reviews.length],
      [s('Nghi trùng', 'Possible duplicates'), jobs.reduce((sum, job) => sum + job.suspected, 0)],
    ] : []),
  ];

  return <section aria-label={tiktok ? 'AI TikTok' : 'AI Auto Discovery'} className="space-y-4">
    {!overview && !error && <p role="status" className="text-sm text-muted">{s('Đang tải cấu hình…', 'Loading settings…')}</p>}
    {error && <p className="rounded-xl border border-line bg-card p-3 text-sm text-primary" role="alert">{error}</p>}
    {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
    {overview && tiktok && <TikTokBatchForm key={videoFormVersion} maxBatch={overview.maxBatch}
      configured={overview.geminiConfigured} busy={busy} onSubmit={startTikTok} />}
    {!tiktok && settings && overview && <div className={panel}>
      <DiscoveryConfig value={settings} onChange={setSettings} overview={overview} s={s} />
      {overview.settings?.nextAt && <p className="text-sm">{s('Lịch tiếp theo', 'Next scheduled run')} · {date(overview.settings.nextAt)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void perform(async () => { setSettings(await intakeApi.save({ ...settings, dishes: settings.dishes.map((dish) => dish.trim()).filter(Boolean),
            areas: settings.areas.map((area) => area.trim()).filter(Boolean), sources: settings.sources.map((source) => ({
              ...source, indexes: source.indexes.map((url) => url.trim()).filter(Boolean),
            })) })); await load(); })}>
          {s('Lưu cấu hình', 'Save settings')}</Button>
        <Button disabled={busy} variant="outline" onClick={startDiscovery}>{s('Bắt đầu thu thập', 'Start discovery')}</Button>
        <Button disabled={busy} variant="outline" onClick={() => void perform(async () => setHealth(await intakeApi.health()))}>
          {s('Kiểm tra kết nối', 'Check connections')}</Button>
      </div>
      {health && <p className="text-xs text-muted">Ollama · {health.ollama} · SearXNG · {health.searxng}</p>}
    </div>}
    {!!overview?.runs.length && <label className={label}>{s('Lịch sử lượt chạy', 'Run history')}
      <select className={input} value={runId} onChange={(event) => choose(event.target.value)}>
        <option value="">{s('Chọn lượt chạy', 'Choose a run')}</option>
        {overview.runs.map((item) => <option key={item.id} value={item.id}>{date(item.created_at)}</option>)}
        {run && !overview.runs.some((item) => item.id === run.id) && <option value={run.id}>{date(run.createdAt)}</option>}
      </select>
    </label>}
    {run && <>
      <div className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{s('Tiến trình', 'Progress')} · {date(run.createdAt)}</h2>
          <div className="flex flex-wrap gap-2">
            {!tiktok && run.state === 'active' && <Button size="sm" variant="outline" disabled={busy} onClick={() => action('pause')}>{s('Tạm dừng', 'Pause')}</Button>}
            {!tiktok && run.state === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => action('resume')}>{s('Tiếp tục', 'Resume')}</Button>}
            {!tiktok && ['active','paused'].includes(run.state) && <Button size="sm" variant="outline" disabled={busy} onClick={() => action('stop')}>{s('Dừng lượt và lịch', 'Stop run and schedule')}</Button>}
            {tiktok && run.state === 'active' && <Button size="sm" variant="outline" disabled={busy || !jobs.every((job) => !['queued','running'].includes(job.state))}
              onClick={() => action('close')}>{s('Hoàn tất và bắt đầu lượt mới', 'Finish and start a new batch')}</Button>}
          </div>
        </div>
        {run.cooldown && <p className="text-sm">{message(run.cooldown.reason, s)} · {date(run.cooldown.available_at)}</p>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{tally.map(([text, number]) =>
          <div key={text} className="rounded-xl bg-background p-3"><dt className="text-xs text-muted">{text}</dt><dd className="text-lg font-semibold">{number}</dd></div>)}</dl>
      </div>
      {!!indexJobs.length && <details className={panel}><summary className="cursor-pointer font-semibold">{s('Truy vấn và nguồn khám phá', 'Queries and discovery sources')}</summary>
        {indexJobs.map((job) => <div key={job.id} className="break-all text-sm">{job.payload.query || job.payload.url} · {message(job.result_code, s) || job.state} · {job.payload.found ?? 0}</div>)}
      </details>}
      {jobs.map((job) => <JobCard key={job.id} job={job} kind={kind} openRun={run.state === 'active' || (!tiktok && run.state === 'closed')}
        s={s} refresh={refresh} openOriginal={openOriginal} canVerifyLocally={!!overview?.interactiveVerification} />)}
    </>}
  </section>;
}

function DiscoveryConfig({ value, onChange, s, overview }: { value: IntakeSettings; onChange: (settings: IntakeSettings) => void; s: Say; overview: IntakeOverview }) {
  const update = (change: Partial<IntakeSettings>) => onChange({ ...value, ...change });
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={value.enabled} disabled={!overview.scheduleAllowed} onChange={(event) => update({ enabled: event.target.checked })} />
        {s('Chạy theo lịch', 'Run on schedule')}
      </label>
      {!overview.scheduleAllowed && <span className="text-xs text-muted">AUTO_DISCOVERY_ENABLED=false</span>}
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      {([
        ['intervalMinutes', s('Chu kỳ (phút)', 'Interval (minutes)'), 15, 10080],
        ['queries', s('Truy vấn mỗi lượt', 'Queries per run'), 1, 8],
        ['maxArticles', s('Bài tối đa mỗi lượt', 'Maximum articles per run'), 1, 40],
        ['concurrency', s('Số tác vụ đồng thời', 'Concurrent jobs'), 1, 4],
      ] as const).map(([key, name, min, max]) =>
        <label className={label} key={key}>{name}<input className={input} type="number" min={min} max={max}
          value={value[key] || ''} onChange={(event) => update({ [key]: Number(event.target.value) })} /></label>)}
      <label className={label}>{s('Nhà cung cấp AI', 'AI provider')}
        <select className={input} value={value.provider} onChange={(event) => update({ provider: event.target.value as IntakeSettings['provider'] })}>
          <option value="local">Ollama local</option><option value="gemini">Gemini Free Tier</option><option value="auto">Auto</option>
        </select>
      </label>
      <label className={label}>{s('Model Ollama', 'Ollama model')}
        <input className={input} value={value.model ?? ''} placeholder={overview.localModel || 'OLLAMA_MODEL'}
          maxLength={120} onChange={(event) => update({ model: event.target.value })} /></label>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={label}>{s('Món, phân tách bằng dấu phẩy', 'Dishes separated by commas')}
        <textarea className={input} value={value.dishes.join(',')} rows={3} onChange={(event) => update({ dishes: event.target.value.split(',') })} /></label>
      <label className={label}>{s('Khu vực, phân tách bằng dấu phẩy', 'Areas separated by commas')}
        <textarea className={input} value={value.areas.join(',')} rows={3} onChange={(event) => update({ areas: event.target.value.split(',') })} /></label>
    </div>
    <fieldset className="space-y-3">
      <legend className="font-semibold">{s('Tên miền được phép xử lý', 'Authorized domains')}</legend>
      {value.sources.map((source, index) => {
        const change = (patch: Partial<typeof source>) => update({ sources: value.sources.map((item, i) => i === index ? { ...item, ...patch } : item) });
        return <div key={index} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-2">
          <label className={label}>{s('Tên miền chính xác', 'Exact hostname')}<input className={input} value={source.host} onChange={(event) => change({ host: event.target.value })} /></label>
          <label className={label}>{s('Căn cứ quyền thu thập và AI', 'Collection and AI permission basis')}<input className={input} value={source.basis} onChange={(event) => change({ basis: event.target.value })} /></label>
          <label className={label}>{s('RSS/sitemap tùy chọn, mỗi dòng một link', 'Optional RSS/sitemap URLs, one per line')}
            <textarea className={input} value={source.indexes.join('\n')} onChange={(event) => change({ indexes: event.target.value.split('\n') })} rows={2} /></label>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-1"><input type="checkbox" checked={source.enabled} onChange={(event) => change({ enabled: event.target.checked })} />{s('Bật nguồn', 'Enable')}</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={source.cloud} onChange={(event) => change({ cloud: event.target.checked })} />{s('Cho phép gửi Gemini', 'Allow Gemini')}</label>
            <Button size="sm" variant="outline" onClick={() => update({ sources: value.sources.filter((_, i) => i !== index) })}>{s('Gỡ', 'Remove')}</Button>
          </div>
        </div>;
      })}
      <Button size="sm" variant="outline" disabled={value.sources.length >= 12} onClick={() => update({ sources: [...value.sources, initialSource] })}>{s('Thêm tên miền', 'Add domain')}</Button>
    </fieldset>
  </div>;
}

function JobCard({ job, kind, openRun, s, refresh, openOriginal, canVerifyLocally }: {
  job: IntakeJob; kind: IntakeKind; openRun: boolean; s: Say; refresh: () => Promise<void>;
  openOriginal: (target: IntakeJobReference) => void; canVerifyLocally: boolean;
}) {
  const [result, setResult] = useState<IntakeExtractionResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [media, setMedia] = useState<File>();
  const [tiktokText, setTikTokText] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const load = async () => setResult(await intakeApi.candidates(job.id));
  const perform = async (operation: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await operation(); }
    catch (err) { setError(displayError(err, s)); }
    finally { setBusy(false); }
  };
  const terminal = ['completed','failed','blocked'].includes(job.state);
  const isTikTok = kind === 'tiktok';
  const code = job.result_code ?? '';
  const isPhoto = job.payload.postKind === 'photo';
  const upload = isTikTok && !isPhoto && terminal && openRun && !!job.payload.videoId
    && (['TIKTOK_VIDEO_NEEDED','TIKTOK_METADATA_UNAVAILABLE','TIKTOK_TRANSCRIPT_EMPTY'].includes(code) || code.startsWith('AI_'))
    && !job.reviews.some((review) => review.status !== 'DRAFT');
  const verifyAccess = isPhoto && canVerifyLocally && code === 'TIKTOK_ACCESS_VERIFICATION_REQUIRED';
  const readLinkAgain = isTikTok && ['TIKTOK_METADATA_UNAVAILABLE','TIKTOK_VIDEO_NEEDED','TIKTOK_TRANSCRIPT_EMPTY',
    'TIKTOK_PHOTOS_UNAVAILABLE','TIKTOK_ACCESS_VERIFICATION_REQUIRED'].includes(code);
  const duplicate = code.endsWith('_DUPLICATE');
  const original = job.originalJob;
  const retryable = openRun && terminal && !duplicate && code !== 'TIKTOK_REJECTED' && !job.reviews.some((review) => review.status !== 'DRAFT');
  const states: Record<IntakeJob['state'], string> = { queued: s('Đang chờ', 'Queued'), running: s('Đang xử lý', 'Processing'),
    completed: s('Đã xử lý', 'Processed'), blocked: s('Chờ bổ sung', 'Action needed'), failed: s('Lỗi', 'Error'), cancelled: s('Đã dừng', 'Stopped') };
  return <article id={'intake-job-' + job.id} className={panel + ' scroll-mt-20'}>
    <div className="flex gap-3">
      {job.payload.thumbnail && <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-background">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={job.payload.thumbnail} referrerPolicy="no-referrer" className="h-full w-full object-cover" loading="lazy" />
      </div>}
      <div className="min-w-0">
        <h3 className="break-words font-semibold">{job.payload.title || job.payload.videoId || job.payload.url}</h3>
        <p className="text-sm text-muted">{states[job.state]}{code && ' · ' + message(code, s)}</p>
        {job.payload.url && <a className="text-sm text-primary" href={job.payload.url} target="_blank" rel="noreferrer">{s('Xem nguồn gốc', 'Open original source')}</a>}
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-primary">{error}</p>}
    {job.payload.metrics?.totalMs != null && <p className="text-xs text-muted">
      {s('Thời gian', 'Time')} · {(job.payload.metrics.totalMs / 1000).toFixed(1)} s
      {job.payload.metrics.aiMs != null && ' · AI ' + (job.payload.metrics.aiMs / 1000).toFixed(1) + ' s'}
      {job.payload.metrics.videoAnalysisMs != null && ' · Video ' + (job.payload.metrics.videoAnalysisMs / 1000).toFixed(1) + ' s'}
      {job.payload.metrics.photoCount != null && ' · ' + s('Đã đọc', 'Read') + ' ' + job.payload.metrics.photoCount + s(' ảnh', ' images')}
    </p>}
    <div className="flex flex-wrap gap-2">
      {original && <Button size="sm" variant="outline" onClick={() => openOriginal(original)}>
        {s('Mở lượt gốc', 'Open original run')}
      </Button>}
      {!!job.reviews.length && <Button size="sm" variant="outline" disabled={busy} onClick={() => {
        if (result?.id === job.extraction_job_id) setResult(undefined);
        else void perform(load);
      }}>{result?.id === job.extraction_job_id ? s('Ẩn quán', 'Hide venues') : s('Xem quán', 'View venues') + ' (' + job.reviews.length + ')'}</Button>}
      {retryable && <Button size="sm" variant={readLinkAgain ? 'primary' : 'outline'} disabled={busy} onClick={() => {
        if (readLinkAgain) {
          const prompt = verifyAccess
            ? s('Mở cửa sổ TikTok để bạn xác minh? Sau khi xác minh xong, LOCA_VIA sẽ gửi các ảnh của bài này tới Gemini.',
                'Open TikTok for verification? Once you verify access, LOCA_VIA will send this post’s images to Gemini.')
            : s('Phân tích bài TikTok từ link này bằng Gemini?', 'Analyze this TikTok post from its link with Gemini?');
          if (!window.confirm(prompt)) return;
        }
        void perform(async () => { await intakeApi.retry(job.id, undefined, verifyAccess); setResult(undefined); await refresh(); });
      }}>
        {verifyAccess ? s('Xác minh trên TikTok', 'Verify on TikTok') : readLinkAgain ? s('Phân tích từ link', 'Analyze from link')
          : code === 'READY_FOR_REVIEW' ? s('Phân tích lại', 'Analyze again') : s('Thử lại', 'Retry')}</Button>}
      {isTikTok && openRun && terminal && !duplicate && !job.reviews.length && job.payload.videoId && code !== 'TIKTOK_REJECTED' &&
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void perform(async () => { await intakeApi.dismiss(job.id); await refresh(); })}>
          {isPhoto ? s('Loại bài ảnh', 'Dismiss photo post') : s('Loại video', 'Dismiss video')}</Button>}
    </div>
    {upload && code === 'TIKTOK_METADATA_UNAVAILABLE' && <form className="space-y-2 rounded-xl border border-line p-3" onSubmit={(event) => {
      event.preventDefault();
      const text = tiktokText.trim();
      if (text.length < 3 || busy || !window.confirm(s('Bạn có chắc chắn muốn gửi nội dung này tới Gemini?', 'Send this text to Gemini?'))) return;
      void perform(async () => { await intakeApi.retry(job.id, text); setTikTokText(''); setResult(undefined); await refresh(); });
    }}>
      <label className={label}>{s('Bổ sung tiêu đề hoặc mô tả', 'Add a title or description')}
        <textarea className={input} rows={2} required maxLength={4000} value={tiktokText}
          onChange={(event) => setTikTokText(event.target.value)} />
      </label>
      <Button size="sm" disabled={busy || tiktokText.trim().length < 3} type="submit">{s('Phân tích nội dung đã bổ sung', 'Analyze added text')}</Button>
    </form>}
    {upload && <form className="space-y-2 rounded-xl border border-line p-3" onSubmit={(event) => {
      event.preventDefault();
      if (media && confirmed) void perform(async () => { await intakeApi.upload(job.id, media); setMedia(undefined); await refresh(); });
    }}>
      <label className={label}>{s('Video MP4 có quyền xử lý, tối đa 8 MB và 60 giây', 'Authorized MP4, at most 8 MB and 60 seconds')}
        <input type="file" accept="video/mp4,.mp4" className={input} onChange={(event) => setMedia(event.target.files?.[0])} /></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        {s('Tôi có quyền gửi video này tới Gemini.', 'I have permission to send this video to Gemini.')}</label>
      <Button size="sm" disabled={busy || !media || !confirmed} type="submit">{s('Phân tích video', 'Analyze video')}</Button>
    </form>}
    {result?.id === job.extraction_job_id && result.candidates.map((candidate) => <CandidateCard key={candidate.id} job={job} candidate={candidate}
      review={job.reviews.find((review) => review.id === candidate.id)} s={s} disabled={busy} perform={perform} refresh={async () => { await load(); await refresh(); }} />)}
  </article>;
}

function CandidateCard({ job, candidate, review, s, disabled, perform, refresh }: {
  job: IntakeJob; candidate: IntakeCandidate; review?: ReviewSummary; s: Say; disabled: boolean;
  perform: (operation: () => Promise<void>) => Promise<void>; refresh: () => Promise<void>;
}) {
  const draft = candidate.edited ?? candidate.original;
  const [name, setName] = useState(draft.fields.name ?? '');
  const [dishes, setDishes] = useState(draft.menu.length ? draft.menu.map((dish) => dish.name).join('; ') : draft.fields.dishes ?? '');
  const [address, setAddress] = useState(draft.fields.address ?? '');
  const editable = !review?.submissionId && (!review || review.status === 'DRAFT');
  const save = () => intakeApi.edit(job.id, candidate.id, { fields: { ...draft.fields, name: name.trim() || null,
    dishes: dishes.trim() || null, address: address.trim() || null },
    menu: dishes.split(';').map((dish) => dish.trim()).filter(Boolean).map((dish) => ({ name: dish, price: null })),
    verificationFields: draft.verificationFields }, candidate.editedAt);
  return <div className="space-y-3 rounded-xl border border-line p-3">
    <div className="grid gap-3 sm:grid-cols-3">
      <label className={label}>{s('Tên quán', 'Venue name')}<input className={input} value={name} disabled={!editable} maxLength={240} onChange={(event) => setName(event.target.value)} /></label>
      <label className={label}>{s('Món, cách nhau bằng dấu chấm phẩy', 'Dishes separated by semicolons')}<input className={input} value={dishes} disabled={!editable} maxLength={240} onChange={(event) => setDishes(event.target.value)} /></label>
      <label className={label}>{s('Địa chỉ', 'Address')}<input className={input} value={address} disabled={!editable} maxLength={240} onChange={(event) => setAddress(event.target.value)} /></label>
    </div>
    {(!name || !address || !dishes) && <p className="text-xs text-muted">{s('Cần bổ sung trường còn trống và xác minh trong hồ sơ.', 'Complete missing fields and verify them in the review case.')}</p>}
    {!name && candidate.suggestedName && editable && <Button size="sm" variant="outline" type="button" onClick={() => setName(candidate.suggestedName!)}>
      {s('Dùng món làm nhãn tạm', 'Use dish as a temporary label')} · {candidate.suggestedName}</Button>}
    {!!candidate.evidence.length && <details><summary className="cursor-pointer text-sm font-medium">{s('Bằng chứng nguồn', 'Source evidence')}</summary>
      <ul className="space-y-1 pt-1 text-sm text-muted">{candidate.evidence.map((item, index) =>
        <li key={index} className="break-words">{item.excerpt}</li>)}</ul></details>}
    {!!candidate.matches.length && <div className="text-sm"><p>{s('Bản ghi có thể trùng', 'Possible duplicate records')}</p>
      {candidate.matches.map((item) => <p className="text-xs text-muted" key={item.id}>
        {item.name} · {item.address || s('Chưa rõ địa chỉ', 'Unknown address')}
        {item.kind === 'submission' && <Link className="ml-1 font-semibold text-primary" href={'/admin/data-studio/review?case=' + item.id}>
          {s('Đối chiếu hồ sơ', 'Compare case')}</Link>}
      </p>)}</div>}
    <div className="flex flex-wrap items-center gap-2">
      {editable && <Button variant="outline" size="sm" disabled={disabled} onClick={() => void perform(async () => { await save(); await refresh(); })}>{s('Lưu chỉnh sửa', 'Save edits')}</Button>}
      {review?.submissionId && <Link className="text-sm font-semibold text-primary" href={'/admin/data-studio/review?case=' + review.submissionId}>
        {s('Mở hồ sơ kiểm duyệt', 'Open review case')}</Link>}
      {review?.status === 'DRAFT' && !review.submissionId && <>
        <Button size="sm" disabled={disabled} onClick={() => void perform(async () => {
          await save(); await intakeApi.decide(job.id, candidate.id, 'review'); await refresh();
        })}>{s('Đưa vào kiểm duyệt', 'Send to review')}</Button>
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => void perform(async () => {
          await intakeApi.decide(job.id, candidate.id, 'reject'); await refresh();
        })}>{s('Từ chối', 'Reject')}</Button>
      </>}
      {review?.status === 'APPROVED' && <span className="text-sm">{s('Đã duyệt', 'Approved')}</span>}
      {review?.status === 'REJECTED' && <span className="text-sm">{s('Đã từ chối', 'Rejected')}</span>}
    </div>
  </div>;
}
