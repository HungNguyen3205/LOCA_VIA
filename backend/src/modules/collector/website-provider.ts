import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { load } from 'cheerio';
import robotsParser from 'robots-parser';
import type { CollectorProvider, SourceContent, SourcePlatform } from '@locavia/shared';
import { cleanText, identifyUrl, publicAddress } from './collector-policy';

const AGENT = 'LocaviaCollector/1.0';
const MAX_RESPONSE = 768 * 1024;
const REDIRECTS = [301, 302, 303, 307, 308];

export class FetchPolicyError extends Error {
  constructor(readonly code: string, readonly retryable = false, readonly retryAfterSeconds?: number) { super(code); }
}

export interface PageResponse {
  status: number;
  contentType: string;
  location?: string; retryAfter?: string;
  robots?: string;
  text: string;
}

const isoDate = (value?: string) => {
  const time = value && Date.parse(value);
  return time && Number.isFinite(time) ? new Date(time).toISOString() : undefined;
};

function htmlText(fragment: string) {
  const $ = load(fragment);
  $('script, style, iframe, object, noscript, template').remove();
  $('br, p, li, div, h1, h2, h3').after('\n');
  return cleanText($('body').text());
}

export function extractWebsite(text: string, current: URL, rss: boolean, discovery = false) {
  const content: SourceContent = {};
  let canonicalUrl = current.href;
  let noAi = false;
  if (rss) {
    const $ = load(text, { xml: true });
    if (!$('rss, feed, RDF, rdf\\:RDF').length) throw new FetchPolicyError('UNSUPPORTED_CONTENT');
    const entries = $('item, entry').slice(0, 12).map((_, entry) => {
      const node = $(entry);
      const title = cleanText(node.children('title').first().text()).slice(0, 250);
      const summary = htmlText(node.children('description, summary, content').first().text()).slice(0, 1200);
      return [title, summary].filter(Boolean).join('\n');
    }).get();
    content.title = cleanText($('channel > title, feed > title').first().text()).slice(0, 250);
    content.cleanedText = cleanText(entries.join('\n\n')).slice(0, 18000);
    content.publishedAt = isoDate($('channel > pubDate, channel > lastBuildDate, feed > updated').first().text());
    content.metadata = { itemCount: entries.length };
  } else {
    const $ = load(text);
    const meta = (name: string) => $('meta').filter((_, tag) => {
      const key = $(tag).attr('name') ?? $(tag).attr('property');
      return key?.toLowerCase() === name;
    }).first().attr('content');
    const robots = [meta('robots'), meta('locaviacollector')].filter(Boolean).join(' ').toLowerCase();
    if (/\b(?:noarchive|nosnippet|none|max-snippet\s*:\s*0)\b/.test(robots)) throw new FetchPolicyError('ROBOTS_DENIED');
    noAi = /\bnoai\b/.test(robots);
    content.title = cleanText(meta('og:title') ?? $('title').first().text()).slice(0, 250);
    const description = cleanText(meta('description') ?? meta('og:description') ?? '').slice(0, 1200);
    const link = $('link[rel="canonical"]').first().attr('href');
    if (link) {
      try {
        const target = new URL(link, current);
        if (target.origin === current.origin) canonicalUrl = identifyUrl(target.href)?.canonicalUrl ?? canonicalUrl;
      } catch { /* Keep the fetched URL. */ }
    }

    const restaurants: Record<string, unknown>[] = [];
    let nodesRemaining = 100;
    const readJsonLd = (value: unknown, depth = 0) => {
      if (depth > 6 || --nodesRemaining < 0 || restaurants.length >= 10 || !value || typeof value !== 'object') return;
      if (Array.isArray(value)) {
        for (const item of value.slice(0, 30)) readJsonLd(item, depth + 1);
        return;
      }
      const record = value as Record<string, unknown>;
      const types = [record['@type']].flat();
      if (types.some((type) => typeof type === 'string' && /(?:^|\/)(Restaurant|FoodEstablishment|CafeOrCoffeeShop)$/i.test(type))) {
        const publicFields: Record<string, unknown> = {};
        for (const key of ['name', 'description', 'servesCuisine', 'priceRange', 'openingHours', 'telephone']) {
          const values = [record[key]].flat().filter((item): item is string => typeof item === 'string')
            .slice(0, 10).map((item) => cleanText(item).slice(0, 500)).filter(Boolean);
          if (values.length) publicFields[key] = Array.isArray(record[key]) ? values : values[0];
        }
        const address = record.address;
        if (typeof address === 'string') publicFields.address = cleanText(address).slice(0, 500);
        else if (address && typeof address === 'object') {
          publicFields.address = Object.fromEntries(
            ['streetAddress', 'addressLocality', 'addressRegion', 'postalCode'].flatMap((key) => {
              const field = (address as Record<string, unknown>)[key];
              return typeof field === 'string' ? [[key, cleanText(field).slice(0, 300)]] : [];
            }),
          );
        }
        if (Object.keys(publicFields).length) restaurants.push(publicFields);
      }
      if (types.some((type) => typeof type === 'string' && /(?:^|\/)(Article|NewsArticle|BlogPosting)$/i.test(type))) {
        if (typeof record.datePublished === 'string') content.publishedAt ??= isoDate(record.datePublished);
      }
      readJsonLd(record['@graph'], depth + 1);
      readJsonLd(record.mainEntity, depth + 1);
    };
    $('script[type="application/ld+json"]').slice(0, 12).each((_, element) => {
      const json = $(element).text();
      if (json.length > 45000) return;
      try { readJsonLd(JSON.parse(json)); } catch { /* Skip malformed structured metadata. */ }
    });
    content.publishedAt = isoDate(meta('article:published_time')) ?? content.publishedAt;
    content.metadata = { description, restaurants };
    const names = restaurants.flatMap((restaurant) => typeof restaurant.name === 'string' ? [restaurant.name] : []);
    if (names.length) content.placeNames = [...new Set(names)];
    $('script, style, iframe, object, noscript, template, nav, footer, header, aside, form, [hidden], [aria-hidden="true"]').remove();
    if (discovery) $('[id*="comment"], [class*="comment"], [class*="advert"], [class*="sidebar"], [id*="sidebar"]').remove();
    const article = $('article').first();
    const main = $('main').first();
    $('br, p, li, div, h1, h2, h3').after('\n');
    content.cleanedText = cleanText((article.length ? article : main.length ? main : $('body')).text()).slice(0, discovery ? 24000 : 18000);
    if (!content.cleanedText) content.cleanedText = description;
  }
  if (!content.title && !content.cleanedText && !content.placeNames?.length) throw new FetchPolicyError('NO_CONTENT');
  return { canonicalUrl, content, noAi };
}

@Injectable()
export class WebsiteProvider {
  private readonly allowedHosts: Set<string>;
  private readonly nextRequest = new Map<string, number>();

  constructor(config: ConfigService) {
    this.allowedHosts = new Set((config.get<string>('COLLECTOR_ALLOWED_HOSTS') ?? '').split(',')
      .map((host) => host.trim().toLowerCase()).filter((host) =>
        /^[a-z0-9.-]+$/.test(host) && identifyUrl('https://' + host)?.platform === 'website',
      ));
  }

  describe(id: 'website' | 'rss'): CollectorProvider {
    return {
      id, inputs: id === 'rss' ? ['url', 'feed', 'text'] : ['url', 'text'],
      status: this.allowedHosts.size ? 'available' : 'not_configured',
      capabilities: this.allowedHosts.size ? ['manual', 'automatic', 'discovery_link'] : ['manual', 'discovery_link'],
      authorization: 'allowlist_and_rights',
    };
  }

  canFetch(input: string) {
    const reference = identifyUrl(input);
    if (!reference || !['website', 'rss'].includes(reference.platform)) return false;
    const url = new URL(input);
    return url.protocol === 'https:' && this.allowedHosts.has(url.hostname);
  }

  protected async resolveHost(host: string, signal: AbortSignal) {
    const addresses = await new Promise<Awaited<ReturnType<typeof resolveAll>>>((resolve, reject) => {
      const abort = () => reject(new FetchPolicyError('TIMEOUT', true));
      signal.addEventListener('abort', abort, { once: true });
      resolveAll(host).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
    });
    if (!addresses.length || addresses.some(({ address }) => !publicAddress(address))) {
      throw new FetchPolicyError('UNSAFE_ADDRESS');
    }
    return addresses[0];
  }

  protected async get(url: URL, signal: AbortSignal, allowed = (value: string) => this.canFetch(value)): Promise<PageResponse> {
    if (!allowed(url.href)) throw new FetchPolicyError('HOST_NOT_ALLOWED');
    const aligned = Math.max(Date.now(), this.nextRequest.get(url.hostname) ?? 0);
    if (aligned - Date.now() > 3000) throw new FetchPolicyError('RATE_LIMITED', true);
    this.nextRequest.set(url.hostname, aligned + 1000);
    // Wait abortably, including time spent on DNS and receiving the response body.
    if (aligned > Date.now()) await new Promise<void>((resolve, reject) => {
      const abort = () => { clearTimeout(timer); reject(new FetchPolicyError('TIMEOUT', true)); };
      const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, aligned - Date.now());
      signal.addEventListener('abort', abort, { once: true });
    });
    signal.throwIfAborted();
    const { address, family } = await this.resolveHost(url.hostname, signal);
    return new Promise((resolve, reject) => {
      const req = request(url, {
        agent: false, family, signal,
        lookup: (_host, _options, callback) => callback(null, address, family),
        headers: { 'User-Agent': AGENT, Accept: 'text/html, application/xhtml+xml, application/rss+xml, application/atom+xml, application/xml, text/xml, text/plain' },
      }, (res) => {
        const status = res.statusCode ?? 502;
        const result = {
          status, contentType: res.headers['content-type'] ?? '', location: res.headers.location,
          retryAfter: String(res.headers['retry-after'] ?? ''),
          robots: String(res.headers['x-robots-tag'] ?? ''), text: '',
        };
        if (status < 200 || status >= 300) {
          res.destroy();
          resolve(result);
          return;
        }
        const encoding = res.headers['content-encoding'];
        const charset = /charset\s*=\s*["']?([-\w]+)/i.exec(result.contentType)?.[1] ?? 'utf-8';
        let decoder: TextDecoder;
        try { decoder = new TextDecoder(charset); }
        catch { res.destroy(); reject(new FetchPolicyError('UNSUPPORTED_CONTENT')); return; }
        if ((encoding && encoding !== 'identity') || Number(res.headers['content-length']) > MAX_RESPONSE) {
          res.destroy();
          reject(new FetchPolicyError(encoding && encoding !== 'identity' ? 'UNSUPPORTED_CONTENT' : 'RESPONSE_TOO_LARGE'));
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > MAX_RESPONSE) {
            res.destroy();
            reject(new FetchPolicyError('RESPONSE_TOO_LARGE'));
          } else chunks.push(chunk);
        });
        res.on('end', () => resolve({ ...result, text: decoder.decode(Buffer.concat(chunks)) }));
        res.on('error', reject);
      });
      req.on('error', reject);
      req.end();
    });
  }

  async collect(input: string, platform: SourcePlatform) {
    const { response, current, header } = await this.readAuthorized(input);
    const type = response.contentType.split(';')[0].trim().toLowerCase();
    const rss = type === 'application/rss+xml' || type === 'application/atom+xml'
      || (platform === 'rss' && ['application/xml', 'text/xml'].includes(type));
    if (!rss && (platform === 'rss' || !['text/html', 'application/xhtml+xml'].includes(type))) {
      throw new FetchPolicyError('UNSUPPORTED_CONTENT');
    }
    const result = extractWebsite(response.text, current, rss);
    return { ...result, noAi: result.noAi || /\bnoai\b/.test(header), method: rss ? 'rss' as const : 'website' as const };
  }

  async discoveryPage(input: string, allowed: (value: string) => boolean, index = false) {
    const { response, current, header, sitemaps } = await this.readAuthorized(input, allowed);
    const type = response.contentType.split(';')[0].trim().toLowerCase();
    if (index && /^(?:application|text)\/(?:rss\+xml|atom\+xml|xml)$/.test(type)) {
      return { xml: response.text, url: current.href, sitemaps };
    }
    if (!['text/html', 'application/xhtml+xml'].includes(type)) throw new FetchPolicyError('UNSUPPORTED_CONTENT');
    if (index) {
      const $ = load(response.text);
      const feeds = $('link[rel="alternate"]').toArray().flatMap((item) => {
        const href = $(item).attr('href');
        if (!href || !/rss|atom/i.test($(item).attr('type') ?? '')) return [];
        try { return [new URL(href, current).href]; } catch { return []; }
      });
      return { xml: '', url: current.href, sitemaps: [...sitemaps, ...feeds] };
    }
    const page = extractWebsite(response.text, current, false, true);
    return { ...page, noAi: page.noAi || /\bnoai\b/.test(header) };
  }

  private async readAuthorized(input: string, allowed = (value: string) => this.canFetch(value)) {
    const rateLimit = (value?: string) => {
      const seconds = /^\d+$/.test(value ?? '') ? Number(value) : (Date.parse(value ?? '') - Date.now()) / 1000;
      return new FetchPolicyError('RATE_LIMITED', true, Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : undefined);
    };
    const signal = AbortSignal.timeout(18000);
    let current = new URL(input);
    const policies = new Map<string, ReturnType<typeof robotsParser>>();
    try {
      for (let redirect = 0; redirect <= 3; redirect++) {
        if (!allowed(current.href)) throw new FetchPolicyError('HOST_NOT_ALLOWED');
        let policy = policies.get(current.origin);
        if (!policy) {
          const robots = new URL('/robots.txt', current);
          const response = await this.get(robots, signal, allowed);
          if (response.status === 429) throw rateLimit(response.retryAfter);
          if (response.status >= 500) throw new FetchPolicyError('UPSTREAM_FAILURE', true);
          if (response.status !== 404 && response.status !== 410 &&
              !(response.status === 200 && /^text\/plain\b/i.test(response.contentType))) {
            throw new FetchPolicyError('ROBOTS_UNAVAILABLE');
          }
          policy = robotsParser(robots.href, response.status === 200 ? response.text : '');
          policies.set(current.origin, policy);
        }
        if (policy.isAllowed(current.href, AGENT) === false) throw new FetchPolicyError('ROBOTS_DENIED');
        const response = await this.get(current, signal, allowed);
        if (REDIRECTS.includes(response.status)) {
          if (!response.location || redirect === 3) throw new FetchPolicyError('REDIRECT_LIMIT');
          try { current = new URL(response.location, current); }
          catch { throw new FetchPolicyError('REDIRECT_LIMIT'); }
          continue;
        }
        if ([401, 403, 451].includes(response.status)) throw new FetchPolicyError('ACCESS_DENIED');
        if (response.status === 429) throw rateLimit(response.retryAfter);
        if (response.status >= 500) throw new FetchPolicyError('UPSTREAM_FAILURE', true);
        if (response.status !== 200) throw new FetchPolicyError('UPSTREAM_STATUS');
        const header = response.robots?.toLowerCase() ?? '';
        if (/\b(?:noarchive|nosnippet|none|max-snippet\s*:\s*0)\b/.test(header)) throw new FetchPolicyError('ROBOTS_DENIED');
        return { response, current, header, sitemaps: policy.getSitemaps() };
      }
      throw new FetchPolicyError('REDIRECT_LIMIT');
    } catch (error) {
      if (error instanceof FetchPolicyError) throw error;
      throw new FetchPolicyError(signal.aborted ? 'TIMEOUT' : 'NETWORK_FAILURE', true);
    }
  }
}

function resolveAll(host: string) {
  return lookup(host, { all: true, verbatim: true });
}
