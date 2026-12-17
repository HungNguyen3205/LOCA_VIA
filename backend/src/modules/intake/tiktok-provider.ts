import { BadRequestException, Injectable } from '@nestjs/common';
import { FetchPolicyError } from '../collector/website-provider';
import { readProviderBody } from '../extraction/extraction.provider';
import { tiktokUrl } from './intake-policy';
import { canOpenTikTokVerification, readPublicTikTokMedia, type TikTokPhoto } from './tiktok-public-video';

export interface TikTokMetadata {
  title: string; author?: string; description?: string; captions?: string; thumbnail?: string;
}
export interface TikTokDataProvider {
  resolve(input: string): Promise<{ url: string; id: string; kind: 'video' | 'photo' }>;
  metadata(url: string): Promise<TikTokMetadata>;
  playback(url: string, interactive?: boolean): Promise<{ video?: Buffer; photos?: TikTokPhoto[]; verificationRequired?: boolean; metadata: TikTokMetadata } | null>;
}

@Injectable()
export class TikTokEmbedProvider implements TikTokDataProvider {
  async resolve(input: string) {
    const signal = AbortSignal.timeout(10000);
    let current = tiktokUrl(input);
    for (let redirects = 0; current && redirects <= 3; redirects++) {
      if (current.id && current.kind) return { url: current.url, id: current.id, kind: current.kind };
      const response = await fetch(current.url, { redirect: 'manual', signal });
      await response.body?.cancel();
      if (response.status === 429) throw new FetchPolicyError('TIKTOK_RATE_LIMITED', true);
      if (![301,302,303,307,308].includes(response.status)) break;
      const location = response.headers.get('location');
      current = location ? tiktokUrl(new URL(location, current.url).href) : null;
    }
    throw new FetchPolicyError('TIKTOK_REDIRECT_UNAVAILABLE');
  }

  get interactiveVerification() { return canOpenTikTokVerification(); }

  async playback(url: string, interactive = false) {
    const post = tiktokUrl(url);
    if (!post?.id || !post.kind) throw new FetchPolicyError('TIKTOK_URL_INVALID');
    const media = await readPublicTikTokMedia(post.url, post.id, post.kind, maxVideoBytes, interactive);
    if (!media) return null;
    let video: Buffer | undefined;
    if (media.video) {
      try { video = checkedVideo({ buffer: media.video, mimetype: 'video/mp4' }); }
      catch (error) { if (!(error instanceof BadRequestException)) throw error; }
    }
    return { video, photos: media.photos, verificationRequired: media.verificationRequired,
      metadata: { title: media.description?.slice(0, 240) ?? '', description: media.description, author: media.author } };
  }

  async metadata(url: string): Promise<TikTokMetadata> {
    if (!tiktokUrl(url)?.id) throw new FetchPolicyError('TIKTOK_URL_INVALID');
    const endpoint = new URL('https://www.tiktok.com/oembed');
    endpoint.searchParams.set('url', url);
    const response = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      await response.body?.cancel();
      throw new FetchPolicyError(response.status === 429 ? 'TIKTOK_RATE_LIMITED' : 'TIKTOK_METADATA_UNAVAILABLE',
        response.status === 429 || response.status >= 500);
    }
    const data = JSON.parse(await readProviderBody(response, 96 * 1024));
    const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : undefined;
    const image = text(data.thumbnail_url, 2048);
    let thumbnail: string | undefined;
    if (image) {
      try {
        const parsed = new URL(image);
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password &&
            /(?:^|\.)(?:tiktokcdn(?:-[a-z]+)?\.com|tiktokcdn\.net|tiktok\.com|byteoversea\.com)$/.test(parsed.hostname)) {
          thumbnail = parsed.href;
        }
      } catch { /* An unavailable thumbnail does not block extraction. */ }
    }
    return { title: text(data.title, 240) ?? '', description: text(data.title, 4000), author: text(data.author_name, 150), thumbnail };
  }
}

export const maxVideoBytes = 8 * 1024 * 1024;
export const maxVideoSeconds = 60;
export interface VideoUpload { buffer: Buffer; mimetype: string }

function boxes(buffer: Buffer, start: number, end: number) {
  const entries: Array<{ type: string; start: number; end: number }> = [];
  for (let position = start; position < end;) {
    if (position + 8 > end || entries.length >= 1024) throw new BadRequestException('TIKTOK_VIDEO_INVALID');
    const size = buffer.readUInt32BE(position);
    if (size < 8 || position + size > end) throw new BadRequestException('TIKTOK_VIDEO_INVALID');
    entries.push({ type: buffer.toString('ascii', position + 4, position + 8), start: position + 8, end: position + size });
    position += size;
  }
  return entries;
}

export function checkedVideo(file?: VideoUpload) {
  const buffer = file?.buffer;
  if (!buffer || buffer.length > maxVideoBytes || file.mimetype !== 'video/mp4') {
    throw new BadRequestException('TIKTOK_VIDEO_MP4_REQUIRED');
  }
  const top = boxes(buffer, 0, buffer.length);
  const movie = top.find((box) => box.type === 'moov');
  if (top[0]?.type !== 'ftyp' || !movie || !top.some((box) => box.type === 'mdat') || top.some((box) => box.type === 'moof')) {
    throw new BadRequestException('TIKTOK_VIDEO_INVALID');
  }
  const contents = boxes(buffer, movie.start, movie.end);
  const durations = contents.filter((box) => box.type === 'mvhd');
  const tracks = contents.filter((box) => box.type === 'trak');
  if (durations.length !== 1 || !tracks.length || contents.some((box) => box.type === 'mvex')) {
    throw new BadRequestException('TIKTOK_VIDEO_INVALID');
  }
  let hasVideoTrack = false;
  for (const track of tracks) {
    const media = boxes(buffer, track.start, track.end).find((box) => box.type === 'mdia');
    const items = media ? boxes(buffer, media.start, media.end) : [];
    const duration = items.find((box) => box.type === 'mdhd');
    const handler = items.find((box) => box.type === 'hdlr');
    if (!duration || !handler) throw new BadRequestException('TIKTOK_VIDEO_INVALID');
    durations.push(duration);
    hasVideoTrack ||= handler.end - handler.start >= 12 && buffer.toString('ascii', handler.start + 8, handler.start + 12) === 'vide';
  }
  if (!hasVideoTrack) throw new BadRequestException('TIKTOK_VIDEO_INVALID');
  for (const box of durations) {
    const version = buffer[box.start];
    if (version > 1 || box.end - box.start < (version === 1 ? 32 : 20)) throw new BadRequestException('TIKTOK_VIDEO_INVALID');
    const offset = box.start + (version === 1 ? 20 : 12);
    const timescale = buffer.readUInt32BE(offset);
    const units = version === 1 ? buffer.readBigUInt64BE(offset + 4) : BigInt(buffer.readUInt32BE(offset + 4));
    if (!timescale || units <= 0n || units > BigInt(timescale * maxVideoSeconds)) {
      throw new BadRequestException('TIKTOK_VIDEO_DURATION_LIMIT');
    }
  }
  return buffer;
}
