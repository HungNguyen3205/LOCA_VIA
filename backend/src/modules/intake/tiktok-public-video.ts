import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

interface PlaybackPage {
  urls: string[];
  photoUrls: string[][];
  description?: string;
  author?: string;
}

export interface TikTokPhoto {
  index: number;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  buffer: Buffer;
}

interface Playback {
  video?: Buffer;
  photos?: TikTokPhoto[];
  verificationRequired?: boolean;
  description?: string;
  author?: string;
}

type PublicPost = {
  id?: string;
  desc?: string;
  author?: { uniqueId?: string };
  video?: { playAddr?: string; PlayAddrStruct?: { UrlList?: string[] };
    bitrateInfo?: { PlayAddr?: { UrlList?: string[] }; playAddr?: { urlList?: string[] } }[] };
  imagePost?: { images?: Array<{ imageURL?: { urlList?: string[]; UrlList?: string[] };
    imageUrl?: { urlList?: string[] }; displayImage?: { urlList?: string[] } }> };
};

const maxPhotos = 40;
const maxPhotoBytes = 4 * 1024 * 1024;
const maxAlbumBytes = 24 * 1024 * 1024;

export function publicPlaybackPage(item: PublicPost | undefined, postId: string): PlaybackPage | null {
  if (item?.id !== postId) return null;
  const v = item.video;
  const urls = [v?.playAddr, ...(v?.PlayAddrStruct?.UrlList ?? []),
    ...(v?.bitrateInfo ?? []).flatMap((b) => b.PlayAddr?.UrlList ?? b.playAddr?.urlList ?? [])];
  const images = item.imagePost?.images;
  return {
    urls: urls.filter((value): value is string => typeof value === 'string' && !!value).slice(0, 30),
    photoUrls: Array.isArray(images) ? images.slice(0, 41).map((image) => {
      const variants = image?.imageURL?.urlList ?? image?.imageURL?.UrlList ?? image?.imageUrl?.urlList ?? image?.displayImage?.urlList;
      return Array.isArray(variants) ? variants.filter((url) => typeof url === 'string' && url.startsWith('https://')).slice(0, 4) : [];
    }) : [],
    description: typeof item.desc === 'string' ? item.desc.trim().slice(0, 4000) : undefined,
    author: typeof item.author?.uniqueId === 'string' ? item.author.uniqueId.slice(0, 150) : undefined,
  };
}

function photoMime(buffer: Buffer): TikTokPhoto['mimeType'] | undefined {
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
}

const timeLimit = 18_000;
const verificationTimeLimit = 180_000;
const profilePrefix = 'locavia-tiktok-';

function browserPath() {
  const candidates = [
    process.env.TIKTOK_BROWSER_PATH,
    ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .filter((folder): folder is string => !!folder)
      .flatMap((folder) => [
        join(folder, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        join(folder, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ]),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  return candidates.find((path) => path && existsSync(path));
}

export function canOpenTikTokVerification() {
  const desktop = ['win32','darwin'].includes(process.platform) || Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY);
  return process.env.NODE_ENV === 'development' && desktop && Boolean(browserPath());
}

function isTikTokMedia(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port &&
      /^[\w.-]+\.(?:tiktok\.com|tiktokcdn(?:-[a-z]+)?\.com|tiktokcdn\.net|byteoversea\.com|ibyteimg\.com|ibytedtos\.com)$/i.test(parsed.hostname);
  } catch { return false; }
}

// Read the public page in an isolated, anonymous browser. Only media that matches
// the public post's own playback URLs is passed to the Collector.
export async function readPublicTikTokMedia(url: string, postId: string, kind: 'photo' | 'video', maxBytes: number,
  interactive = false): Promise<Playback | null> {
  const isPhoto = kind === 'photo';
  const resourceBytes = isPhoto ? maxPhotoBytes : maxBytes;
  const executable = browserPath();
  if (!executable || (interactive && !canOpenTikTokVerification())) return null;
  const temp = await realpath(tmpdir());
  const profile = await mkdtemp(join(temp, profilePrefix));
  const supportedEnvironment = new Set(['path','systemroot','windir','localappdata','userprofile','temp','tmp','home',
    'display','wayland_display','xdg_runtime_dir','ld_library_path','lang']);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => supportedEnvironment.has(key.toLowerCase())));
  const browser = spawn(executable, [
    ...(interactive ? ['--new-window'] : ['--headless=new']), '--disable-gpu', '--disable-background-networking', '--no-first-run',
    '--autoplay-policy=no-user-gesture-required', '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank',
  ], { windowsHide: !interactive, stdio: 'ignore', env });
  let exited = false;
  browser.once('error', () => { exited = true; });
  browser.once('exit', () => { exited = true; });
  let socket: WebSocket | undefined;
  let nextId = 0;
  const pending = new Map<number, (value: unknown, failed: boolean) => void>();
  const mediaResponses = new Map<string, { url: string; finished: boolean }>();
  const detailResponses = new Map<string, boolean>();
  let album: PlaybackPage | null = null;
  let photoTargets: string[][] = [];
  const photos = new Map<number, TikTokPhoto>();
  let albumBytes = 0;
  let publicText: Playback | null = null;
  const startupDeadline = Date.now() + timeLimit;
  const deadline = Date.now() + (interactive ? verificationTimeLimit : timeLimit);
  let verificationRequired = interactive;

  function request<T>(method: string, params: Record<string, unknown> = {}) {
    const id = ++nextId;
    return new Promise<T>((resolve, reject) => {
      if (socket?.readyState !== WebSocket.OPEN) { reject(new Error('Browser disconnected')); return; }
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error('Browser command timed out')); }, 4000);
      pending.set(id, (result, failed) => {
        clearTimeout(timeout);
        if (failed) reject(new Error('Browser command failed'));
        else resolve(result as T);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  try {
    let port: number | undefined;
    while (!exited && Date.now() < startupDeadline && port === undefined) {
      try {
        const file = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
        const value = Number(file.split(/\r?\n/, 1)[0]);
        if (Number.isInteger(value) && value > 0 && value <= 65535) port = value;
      } catch { /* Chrome writes the port after startup. */ }
      if (port === undefined) await delay(200);
    }
    if (!port) return null;
    const response = await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(3000) });
    const tabs = await response.json() as Array<{ type: string; webSocketDebuggerUrl?: string }>;
    const debuggerUrl = tabs.find((tab) => tab.type === 'page')?.webSocketDebuggerUrl;
    if (!debuggerUrl || !debuggerUrl.startsWith('ws://127.0.0.1:' + port + '/')) return null;
    socket = new WebSocket(debuggerUrl);
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(String(data)) as {
        id?: number; error?: unknown; result?: unknown; method?: string;
        params?: { requestId: string; response?: { url: string; status: number; mimeType: string; headers: Record<string, unknown> } };
      };
      if (message.id !== undefined) {
        pending.get(message.id)?.(message.result, !!message.error);
        pending.delete(message.id);
      }
      const { params } = message;
      if (!params) return;
      const media = params.response;
      if (message.method === 'Network.responseReceived' && media?.status === 200) {
        const expectedMedia = isPhoto ? media.mimeType.startsWith('image/') : media.mimeType === 'video/mp4';
        if (expectedMedia && isTikTokMedia(media.url) && mediaResponses.size < (isPhoto ? 240 : 30)) {
          const length = Number(media.headers['content-length'] ?? media.headers['Content-Length']);
          if (!Number.isFinite(length) || length <= resourceBytes) mediaResponses.set(params.requestId, { url: media.url, finished: false });
        } else if (isPhoto && media.mimeType.includes('json') &&
            /^https:\/\/www\.tiktok\.com\/api\/(?:item\/detail|post\/item_detail)\/?(?:\?|$)/.test(media.url)) {
          detailResponses.set(params.requestId, false);
        }
      } else if (message.method === 'Network.loadingFinished') {
        const item = mediaResponses.get(params.requestId);
        if (item) item.finished = true;
        if (detailResponses.has(params.requestId)) detailResponses.set(params.requestId, true);
      }
    });
    while (!exited && socket.readyState === WebSocket.CONNECTING && Date.now() < startupDeadline) await delay(150);
    await request('Page.enable');
    await request('Network.enable', { maxTotalBufferSize: isPhoto ? maxAlbumBytes * 2 : maxBytes * 3, maxResourceBufferSize: resourceBytes });
    await request('Network.setCacheDisabled', { cacheDisabled: true });
    await request('Page.navigate', { url });
    const expression = '(function () {' +
      'if (location.origin !== "https://www.tiktok.com") return null;' +
      'if (document.querySelector(\'img[alt="Captcha"], #captcha-verify-image\')) return {verificationRequired:true};' +
      'try {' +
      ' const scope = JSON.parse(document.getElementById("__UNIVERSAL_DATA_FOR_REHYDRATION__")?.textContent ?? "null")?.__DEFAULT_SCOPE__;' +
      ' const item = (scope?.["webapp.photo-detail"] ?? scope?.["webapp.video-detail"])?.itemInfo?.itemStruct;' +
      ' return (' + publicPlaybackPage.toString() + ')(item, ' + JSON.stringify(postId) + ');' +
      '} catch { return null; } })()';
    while (!exited && Date.now() < deadline) {
      const { result } = await request<{ result: { value?: PlaybackPage | { verificationRequired: true } | null } }>(
        'Runtime.evaluate', { expression, returnByValue: true },
      );
      if (result.value && 'verificationRequired' in result.value) {
        verificationRequired = true;
        if (!interactive) return { verificationRequired };
        await delay(700);
        continue;
      }
      const page = result.value;
      if (page) publicText = { description: page.description, author: page.author };
      if (isPhoto) {
        if (!album && page?.photoUrls.length) album = page;
        for (const [id, finished] of detailResponses) {
          if (album || !finished) continue;
          detailResponses.delete(id);
          try {
            const response = await request<{ body: string; base64Encoded: boolean }>('Network.getResponseBody', { requestId: id });
            const details = JSON.parse(response.base64Encoded ? Buffer.from(response.body, 'base64').toString('utf8') : response.body);
            const post = publicPlaybackPage(details.itemInfo?.itemStruct, postId);
            if (post?.photoUrls.length) album = post;
          } catch { /* The document may expose the album after hydration. */ }
        }
        if (album && !photoTargets.length) {
          verificationRequired = false;
          publicText = { description: album.description, author: album.author };
          if (album.photoUrls.length > maxPhotos) return publicText;
          photoTargets = album.photoUrls.map((variants) => variants.filter(isTikTokMedia).slice(0, 2));
          if (photoTargets.some((variants) => !variants.length)) return publicText;
          const urls = JSON.stringify([...new Set(photoTargets.flat())]);
          await request('Runtime.evaluate', {
            expression: 'globalThis.locaviaPublicPhotos = ' + urls + '.map(url => {const image=new Image();image.src=url;return image});undefined',
          });
        }
      }

      for (const [id, media] of mediaResponses) {
        const indices = isPhoto ? photoTargets.flatMap((variants, i) => variants.includes(media.url) && !photos.has(i) ? [i] : []) : [];
        if (!media.finished || (isPhoto ? !indices.length : !page?.urls.includes(media.url))) continue;
        mediaResponses.delete(id);
        try {
          const body = await request<{ body: string; base64Encoded: boolean }>('Network.getResponseBody', { requestId: id });
          if (!body.base64Encoded || body.body.length > Math.ceil(resourceBytes / 3) * 4) continue;
          const buffer = Buffer.from(body.body, 'base64');
          if (buffer.length > resourceBytes) continue;
          if (!isPhoto && buffer.toString('ascii', 4, 8) === 'ftyp') return { ...publicText, video: buffer };
          if (isPhoto) {
            const mimeType = photoMime(buffer);
            if (!mimeType) continue;
            albumBytes += buffer.length * indices.length;
            if (albumBytes > maxAlbumBytes) return publicText;
            for (const i of indices) photos.set(i, { index: i + 1, mimeType, buffer });
            if (photos.size === photoTargets.length) return { ...publicText, photos: [...photos.values()].sort((a, b) => a.index - b.index) };
          }
        } catch { /* The player may request another rendition. */ }
      }
      await delay(250);
    }
    return verificationRequired ? { verificationRequired } : publicText;
  } catch {
    return verificationRequired ? { verificationRequired } : publicText;
  } finally {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ id: ++nextId, method: 'Browser.close' }));
      socket.close();
    }
    for (let pass = 0; pass < 6 && !exited; pass++) await delay(100);
    if (!exited) browser.kill();
    const actual = await realpath(profile).catch(() => '');
    if (dirname(actual) === temp && basename(actual).startsWith(profilePrefix)) {
      await rm(actual, { recursive: true, force: true, maxRetries: 2 }).catch(() => {});
    }
  }
}
