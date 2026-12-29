import { createHash } from 'node:crypto';
import { BlockList, isIP } from 'node:net';
import {
  relevanceDimensions, type FoodExtractionInput, type LocalRelevanceAssessment,
  type RawCollection, type RelevanceDimension, type SourceContent, type SourceReference, type SourceRights,
} from '@locavia/shared';

export const MAX_BATCH = 30;
export const MAX_ATTEMPTS = 3;

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function cleanText(value: string) {
  return value.normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function searchKey(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/\bmy quang\b/g, 'mi quang').replace(/\bbanh trang cuon heo\b/g, 'banh trang cuon thit heo');
}

const belongsTo = (host: string, domain: string) => host === domain || host.endsWith('.' + domain);

export function identifyUrl(input: string, rss = false): SourceReference | undefined {
  if (input.length > 2048 || /[\s\\\u0000-\u001f\u007f]/u.test(input.trim())) return;
  let url: URL;
  try { url = new URL(input.trim()); } catch { return; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return;
  const host = url.hostname.replace(/\.$/, '');
  if (!host.includes('.') || isIP(host) || host.startsWith('[') || host.endsWith('.localhost')) return;
  url.hostname = host;
  url.hash = '';
  const tracking = /^(utm_.+|fbclid|gclid|dclid|msclkid|igshid|mc_cid|mc_eid|_ga|_gl)$/i;
  for (const key of [...url.searchParams.keys()]) {
    if (/^(access_token|auth_token|api[_-]?key|password|session[_-]?id|signature|token|x-amz-.+)$/i.test(key)) return;
    if (tracking.test(key)) url.searchParams.delete(key);
  }
  if (belongsTo(host, 'facebook.com') || belongsTo(host, 'fb.watch') || belongsTo(host, 'fb.com')) {
    const id = url.pathname.match(/\/(?:posts|videos|reel)\/([a-z0-9]+)\/?$/i)?.[1]
      ?? url.searchParams.get('story_fbid') ?? (url.pathname.startsWith('/watch') ? url.searchParams.get('v') : null);
    if (['facebook.com', 'm.facebook.com', 'mbasic.facebook.com', 'fb.com'].includes(host)) url.hostname = 'www.facebook.com';
    url.protocol = 'https:';
    for (const key of ['mibextid', 'ref', 'refsrc', '__cft__', '__tn__']) url.searchParams.delete(key);
    return { platform: 'facebook', canonicalUrl: url.href, externalContentId: id && /^[a-z0-9]{5,100}$/i.test(id) ? id : undefined };
  }
  if (belongsTo(host, 'tiktok.com')) {
    const id = url.pathname.match(/\/(?:video|photo)\/(\d{5,32})(?:\/|$)/)?.[1];
    for (const key of ['_t', '_r', 'is_from_webapp', 'sender_device', 'share_app_id', 'share_link_id']) url.searchParams.delete(key);
    url.protocol = 'https:';
    if (id) {
      url.hostname = 'www.tiktok.com';
      url.pathname = url.pathname.replace(/\/+$/, '');
      url.search = '';
    }
    return { platform: 'tiktok', canonicalUrl: url.href, externalContentId: id };
  }
  // Keep path and query order for websites. Sites can attach meaning to both.
  return {
    platform: rss || /(?:\/feed\/?$|\/rss\/?$|\/(?:rss|feed|atom)\.xml$|\.rss$|\.atom$)/i.test(url.pathname) ? 'rss' : 'website',
    canonicalUrl: url.href,
  };
}

export function identity(reference: SourceReference, hash?: string) {
  if (reference.externalContentId) return reference.platform + ':' + reference.externalContentId;
  if (reference.canonicalUrl) return 'url:' + reference.canonicalUrl;
  return 'content:' + hash;
}

export function contentHash(content: SourceContent) {
  const body = [content.cleanedText, content.transcript, content.notes, content.placeNames?.join('\n'),
    content.dishes?.join('\n'), content.priceNotes].filter(Boolean).join('\n');
  return body ? digest(body.replace(/\s+/g, ' ').trim().toLowerCase()) : undefined;
}

export const localWeights: Record<RelevanceDimension, number> = {
  regionalCuisine: 30, localOwnership: 20, communityRelevance: 20,
  foodTradition: 15, affordability: 10, longstanding: 5,
};

export function assessRelevance(
  supplied: Partial<Record<RelevanceDimension, string>>,
  assessedAt: string,
  weights = localWeights,
): LocalRelevanceAssessment {
  const evidence: LocalRelevanceAssessment['evidence'] = {};
  for (const dimension of relevanceDimensions) {
    const note = cleanText(supplied[dimension] ?? '');
    if (note) evidence[dimension] = note;
  }
  const reasons = relevanceDimensions.filter((dimension) => Boolean(evidence[dimension]));
  const missingEvidence = relevanceDimensions.filter((dimension) => !evidence[dimension]);
  const hasLocalSignal = reasons.some((dimension) => [
    'regionalCuisine', 'localOwnership', 'communityRelevance', 'foodTradition',
  ].includes(dimension) && weights[dimension] > 0);
  const score = reasons.filter((dimension) => weights[dimension] > 0).length >= 2 && hasLocalSignal
    ? Math.round(100 * reasons.reduce((total, dimension) => total + weights[dimension], 0)
      / relevanceDimensions.reduce((total, dimension) => total + weights[dimension], 0))
    : null;
  return {
    score, reasons, missingEvidence, evidence, assessedAt,
    classification: score === null ? 'unknown' : score >= 65 ? 'high' : score >= 35 ? 'medium' : 'low',
  };
}

export function storageAllowed(rights: SourceRights, now = Date.now()) {
  return rights.storage === 'allowed' && (!rights.retentionUntil || Date.parse(rights.retentionUntil) > now);
}

export function extractionInput(source: RawCollection): FoodExtractionInput | undefined {
  if (!storageAllowed(source.rights) || source.rights.ai !== 'allowed') return;
  const { cleanedText, transcript, placeNames, dishes, priceNotes, notes } = source;
  if (!cleanedText && !transcript && !placeNames?.length && !dishes?.length && !priceNotes && !notes) return;
  return {
    sourceId: source.id, platform: source.platform, sourceUrl: source.canonicalUrl,
    title: source.title, cleanedText, transcript, observations: { placeNames, dishes, priceNotes, notes },
    hashtags: source.hashtags, metadata: source.metadata, localRelevanceEvidence: source.localRelevance.evidence,
    collectedAt: source.collectedAt, aiProcessingAllowed: true,
  };
}

const blockedV4 = new BlockList();
for (const [ip, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) blockedV4.addSubnet(ip, bits);

const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new BlockList();
for (const [ip, bits] of [
  ['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20],
] as const) blockedV6.addSubnet(ip, bits, 'ipv6');

export function publicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !blockedV4.check(address);
  return family === 6 && !address.includes('%') && globalV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
}
