import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FetchPolicyError } from '../collector/website-provider';
import { readProviderBody } from '../extraction/extraction.provider';
import { boundedInt } from './intake-policy';
import { serverEndpoint } from './intake-ai';

@Injectable()
export class IntakeSearch {
  readonly base: string | null;
  private readonly pages: number;
  private readonly results: number;
  private readonly timeout: number;

  constructor(config: ConfigService) {
    this.base = serverEndpoint(config.get<string>('SEARXNG_BASE_URL'));
    this.pages = boundedInt(config.get('DISCOVERY_SEARCH_PAGES'), 1, 1, 3);
    this.results = boundedInt(config.get('DISCOVERY_RESULTS_PER_QUERY'), 10, 1, 25);
    this.timeout = boundedInt(config.get('DISCOVERY_SEARCH_TIMEOUT_MS'), 10000, 1000, 20000);
  }

  async search(query: string) {
    if (!this.base) throw new FetchPolicyError('SEARXNG_NOT_CONFIGURED');
    const urls = new Set<string>();
    const signal = AbortSignal.timeout(this.timeout);
    try {
      for (let page = 1; page <= this.pages && urls.size < this.results; page++) {
        const params = new URLSearchParams({ q: query, language: 'vi', format: 'json', pageno: String(page) });
        const res = await fetch(this.base + '/search?' + params, { signal, redirect: 'error' });
        if (!res.ok) {
          const retryAfter = Number(res.headers.get('retry-after'));
          await res.body?.cancel();
          const code = res.status === 403 ? 'SEARXNG_JSON_DISABLED' : res.status === 429 ? 'SEARXNG_RATE_LIMITED' : 'SEARXNG_UNAVAILABLE';
          throw new FetchPolicyError(code, res.status === 429 || res.status >= 500, retryAfter || undefined);
        }
        const data = JSON.parse(await readProviderBody(res, 384 * 1024));
        if (!Array.isArray(data.results)) throw new FetchPolicyError('SEARXNG_INVALID_OUTPUT');
        for (const item of data.results) {
          if (typeof item?.url === 'string' && item.url.length <= 2048) urls.add(item.url);
          if (urls.size >= this.results) break;
        }
        if (!data.results.length) break;
      }
      return [...urls];
    } catch (error) {
      if (error instanceof FetchPolicyError) throw error;
      throw new FetchPolicyError(signal.aborted ? 'SEARXNG_TIMEOUT' : 'SEARXNG_UNAVAILABLE', true);
    }
  }

  async health(base: string | null, endpoint: string) {
    if (!base) return 'not_configured';
    try {
      const response = await fetch(base + endpoint, { signal: AbortSignal.timeout(2000), redirect: 'error' });
      await response.body?.cancel();
      return response.ok ? 'reachable' : 'unavailable';
    } catch { return 'unavailable'; }
  }
}

