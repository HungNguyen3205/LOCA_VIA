import { load } from 'cheerio';
import { identifyUrl, searchKey } from '../collector/collector-policy';

export const discoveryDishes = [
  'mì Quảng', 'bún mắm nêm', 'bún chả cá', 'bún bò', 'bánh canh', 'bánh xèo', 'nem lụi', 'bánh mì',
  'cơm gà', 'cơm bình dân', 'bánh tráng cuốn thịt heo', 'bánh bèo', 'bánh nậm', 'bánh lọc', 'bánh tráng kẹp',
  'ram cuốn cải', 'ốc hút', 'mít trộn', 'chè', 'xôi', 'yaourt muối',
];
export const discoveryAreas = ['Đà Nẵng', 'Hải Châu', 'Thanh Khê', 'Sơn Trà', 'Ngũ Hành Sơn', 'Liên Chiểu', 'Cẩm Lệ', 'Hòa Vang', 'Chợ Cồn'];
const qualities = ['bình dân', 'trong kiệt', 'vỉa hè', 'gia đình', 'lâu đời', 'quán chợ', 'ăn sáng', 'người địa phương', 'ít người biết'];

export function discoveryQueries(cycle: number, dishes: string[], areas: string[], count: number) {
  return Array.from({ length: count }, (_, index) => {
    const position = cycle * count + index;
    const dish = dishes[position % dishes.length];
    const area = areas[(position + Math.floor(position / dishes.length)) % areas.length];
    const quality = qualities[Math.floor(position / dishes.length) % qualities.length];
    return [dish, quality, area, searchKey(area).includes('da nang') ? '' : 'Đà Nẵng'].filter(Boolean).join(' ');
  });
}

export function tiktokUrl(value: string) {
  const ref = identifyUrl(value);
  if (ref?.platform !== 'tiktok') return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || !['tiktok.com','www.tiktok.com','m.tiktok.com','vm.tiktok.com','vt.tiktok.com'].includes(url.hostname)) return null;
  const post = url.pathname.match(/^\/@[\w.-]+\/(video|photo)\/(\d{5,32})\/?$/);
  if (post && ref.externalContentId) {
    return { url: ref.canonicalUrl!, id: ref.externalContentId, kind: post[1] === 'photo' ? 'photo' as const : 'video' as const };
  }
  if ((['vm.tiktok.com','vt.tiktok.com'].includes(url.hostname) && /^\/[\w-]+\/?$/.test(url.pathname)) ||
      (url.hostname === 'www.tiktok.com' && /^\/t\/[\w-]+\/?$/.test(url.pathname))) {
    url.search = '';
    url.hash = '';
    return { url: url.href, id: null, kind: null };
  }
  return null;
}

export interface DiscoverySource { host: string; basis: string; enabled: boolean; indexes: string[]; cloud: boolean }
export type WebProvider = 'local' | 'gemini' | 'auto';
export interface DiscoverySettings {
  enabled: boolean; intervalMinutes: number; queries: number; maxArticles: number; concurrency: number;
  dishes: string[]; areas: string[]; sources: DiscoverySource[]; provider: WebProvider; model?: string;
}
export function sourceFor(value: string, sources: DiscoverySource[]) {
  const ref = identifyUrl(value);
  if (!ref || !['website','rss'].includes(ref.platform) || !ref.canonicalUrl?.startsWith('https://')) return null;
  const host = new URL(ref.canonicalUrl).hostname;
  const source = sources.find((item) => item.enabled && item.host === host);
  return source ? { url: ref.canonicalUrl, source } : null;
}

export function indexLinks(xml: string, base: string, max = 100) {
  const $ = load(xml, { xml: true });
  const root = $('rss, feed, urlset, sitemapindex, rdf\\:RDF').first();
  const isIndex = root.is('sitemapindex');
  const selection = root.find(isIndex ? 'sitemap > loc' : 'url > loc, item > link, entry > link');
  return selection.slice(0, max).toArray().flatMap((item) => {
    const node = $(item);
    if (node.attr('rel') && node.attr('rel') !== 'alternate') return [];
    const value = (node.attr('href') ?? node.text()).trim();
    try { return value ? [{ url: new URL(value, base).href, index: isIndex }] : []; }
    catch { return []; }
  });
}

export function relevantArticle(title: string, body: string, settings: DiscoverySettings) {
  const text = searchKey(title + ' ' + body);
  const geography = [...discoveryAreas, ...settings.areas].some((area) => text.includes(searchKey(area)));
  const food = [...discoveryDishes, ...settings.dishes].some((dish) => text.includes(searchKey(dish)))
    || /\b(quan an|am thuc|dia chi quan|thuc don|mon an)\b/.test(text);
  return food && geography;
}

export function articleSections(body: string) {
  const result: string[] = [];
  for (let offset = 0; offset < body.length && result.length < 5;) {
    let end = Math.min(offset + 6200, body.length);
    if (end < body.length) {
      const line = body.lastIndexOf('\n', end);
      if (line > offset + 3000) end = line + 1;
    }
    result.push(body.slice(offset, end).trim());
    offset = end;
  }
  return result;
}

export function boundedInt(value: unknown, fallback: number, low: number, high: number) {
  const n = Number(value);
  return Number.isInteger(n) && n >= low && n <= high ? n : fallback;
}
