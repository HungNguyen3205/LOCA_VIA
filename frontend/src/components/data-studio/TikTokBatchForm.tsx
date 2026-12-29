import { useRef, useState, type ClipboardEvent } from 'react';
import { useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';

interface PostRow {
  url: string;
  title: string;
}

const emptyRow: PostRow = { url: '', title: '' };
const fieldClass = 'w-full min-w-0 rounded-lg border border-line bg-card px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary';

export function TikTokBatchForm({ maxBatch, configured, busy, onSubmit }: {
  maxBatch: number; configured: boolean; busy: boolean; onSubmit: (links: string, titles: string[]) => void;
}) {
  const vi = useLocale() === 'vi';
  const [rows, setRows] = useState<PostRow[]>([emptyRow]);
  const [pasteLimited, setPasteLimited] = useState(false);
  const links = useRef<Array<HTMLInputElement | null>>([]);
  const filled = rows.filter((row) => row.url.trim()).length;

  function updateRow(index: number, field: keyof PostRow, value: string) {
    setRows((current) => current.map((row, position) => position === index ? { ...row, [field]: value } : row));
  }

  function goToNextRow(index: number) {
    if (index >= maxBatch) return;
    setRows((current) => index === current.length ? [...current, emptyRow] : current);
    requestAnimationFrame(() => links.current[index]?.focus());
  }

  function pasteLinks(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const pasted = event.clipboardData.getData('text').split(/\r\n?|\n/).map((url) => url.trim()).filter(Boolean);
    if (pasted.length < 2) return;
    event.preventDefault();
    const accepted = pasted.slice(0, maxBatch - rows.length + 1);
    setPasteLimited(accepted.length < pasted.length);
    setRows((current) => [
      ...current.slice(0, index),
      ...accepted.map((url, offset) => ({ url, title: offset === 0 ? current[index].title : '' })),
      ...current.slice(index + 1),
    ]);
  }

  return <form className="min-w-0 rounded-xl border border-line bg-card p-3" onSubmit={(event) => {
    event.preventDefault();
    if (busy || !filled) return;
    const confirmed = window.confirm(vi
      ? 'Bạn có chắc chắn muốn gửi không?\n\nVideo hoặc các ảnh trong bài cùng tiêu đề bạn nhập sẽ được gửi tới Gemini.'
      : 'Are you sure you want to send this?\n\nThe video or images and any title you enter will be sent to Gemini.');
    if (confirmed) onSubmit(rows.map((row) => row.url.trim()).join('\n'), rows.map((row) => row.title.trim()));
  }}>
    <fieldset className="min-w-0 space-y-2" disabled={busy}>
      <legend className="pb-2 text-sm font-medium">
        {vi ? 'Link bài TikTok, mỗi dòng một video hoặc bài ảnh' : 'TikTok post URLs, one video or photo post per row'}
      </legend>
      {rows.map((row, index) => {
        const linkLabel = (vi ? 'Link TikTok ' : 'TikTok URL ') + (index + 1);
        const titleLabel = (vi ? 'Tiêu đề ' : 'Title ') + (index + 1);
        return <div key={index} className="grid gap-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <input className={fieldClass} aria-label={linkLabel} placeholder={linkLabel} inputMode="url" autoComplete="off"
            ref={(element) => { links.current[index] = element; }}
            value={row.url} onChange={(event) => updateRow(index, 'url', event.target.value)} maxLength={2048}
            onPaste={(event) => pasteLinks(event, index)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              goToNextRow(index + 1);
            }} />
          <input className={fieldClass} aria-label={titleLabel} placeholder={titleLabel} value={row.title}
            onChange={(event) => updateRow(index, 'title', event.target.value)} maxLength={250} />
        </div>;
      })}
      <p className="text-xs text-muted">{vi ? 'Nhấn Enter ở ô link để thêm dòng.' : 'Press Enter in a URL field to add a row.'} · {filled}/{maxBatch}</p>
      {pasteLimited && <p role="status" className="text-xs text-muted">
        {vi ? 'Một số link dán vào vượt giới hạn của lượt này.' : 'Some pasted URLs exceeded the batch limit.'}
      </p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy || !filled}>{vi ? 'Bắt đầu phân tích' : 'Start analysis'}</Button>
        <Button type="button" size="sm" variant="outline" disabled={busy || rows.length >= maxBatch}
          onClick={() => goToNextRow(rows.length)}>{vi ? 'Thêm dòng' : 'Add row'}</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => {
          setRows([emptyRow]);
          setPasteLimited(false);
          requestAnimationFrame(() => links.current[0]?.focus());
        }}>{vi ? 'Xóa danh sách' : 'Clear list'}</Button>
      </div>
      {!configured && <p className="text-sm text-muted">
        {vi ? 'Gemini Free Tier chưa được cấu hình trên máy chủ.' : 'Gemini Free Tier is unconfigured on the server.'}
      </p>}
    </fieldset>
  </form>;
}
