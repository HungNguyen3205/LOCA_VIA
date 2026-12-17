const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ConfigService } = require('@nestjs/config');
const { discoveryQueries, sourceFor, indexLinks, relevantArticle, tiktokUrl, articleSections } = require('../dist/modules/intake/intake-policy');
const { canFallBack, pausedForQuota, validateIntakeOutput, serverEndpoint } = require('../dist/modules/intake/intake-ai');
const { checkedVideo, maxVideoBytes } = require('../dist/modules/intake/tiktok-provider');
const { WebsiteProvider, FetchPolicyError } = require('../dist/modules/collector/website-provider');
const { validateExtractionOutput } = require('../dist/modules/extraction/extraction.validation');

const source = { host: 'reviews.example.org', enabled: true, cloud: false, basis: 'Fixture license', indexes: [] };
const first = 'Quán Mì Bếp Thử, mì Quảng, 127 Hoàng Diệu, Đà Nẵng.';
const second = 'Quán Bún Mẫu, bún chả cá, chưa rõ địa chỉ.';
const input = { segments: { article_1: first + '\n' + second } };
const row = (name, dish, address, excerpt) => ({ restaurant_name: name, food_names: [dish], address,
  evidence: { restaurant_name: name, food_names: dish, address }, anchor: { segment: 'article_1', excerpt },
  missing_fields: address ? [] : ['address'] });

test('discovery rotates Vietnamese queries and keeps meaningful URL parameters', () => {
  const dishes = ['mì Quảng','bánh xèo','bún mắm'], areas = ['Hải Châu','Thanh Khê'];
  const first = discoveryQueries(0, dishes, areas, 3);
  assert.equal(new Set(first).size, 3);
  assert.notDeepEqual(discoveryQueries(1, dishes, areas, 3), first);
  assert.ok(first.every((query) => query.includes('Đà Nẵng')));
  assert.equal(sourceFor('https://reviews.example.org/a?dish=1&utm_source=x#fragment', [source]).url, 'https://reviews.example.org/a?dish=1');
  for (const url of ['https://www.facebook.com/a','https://www.tiktok.com/@u/video/12345','https://127.0.0.1/a',
    'http://reviews.example.org/a','https://x.reviews.example.org/a','https://reviews.example.org/a?token=x']) {
    assert.equal(sourceFor(url, [source]), null);
  }
  assert.equal(sourceFor('https://reviews.example.org/a', [{ ...source, enabled: false }]), null);
});

test('RSS, Atom, sitemap index and sitemap expose child links only', () => {
  const base = 'https://reviews.example.org/feed';
  assert.deepEqual(indexLinks('<rss><channel><link>https://reviews.example.org/</link><item><link>/a</link></item></channel></rss>', base),
    [{ url: 'https://reviews.example.org/a', index: false }]);
  assert.deepEqual(indexLinks('<feed xmlns="http://www.w3.org/2005/Atom"><entry><link rel="self" href="/entry"/><link href="/b"/></entry></feed>', base),
    [{ url: 'https://reviews.example.org/b', index: false }]);
  assert.deepEqual(indexLinks('<sitemapindex><sitemap><loc>/sitemap-1.xml</loc></sitemap></sitemapindex>', base),
    [{ url: 'https://reviews.example.org/sitemap-1.xml', index: true }]);
  assert.deepEqual(indexLinks('<urlset><url><loc>/review</loc></url></urlset>', base),
    [{ url: 'https://reviews.example.org/review', index: false }]);
});

test('TikTok associates ordered photos only with the requested public post', () => {
  const { publicPlaybackPage } = require('../dist/modules/intake/tiktok-public-video');
  const imageUrl = 'https://p16-sign.tiktokcdn.com/first.jpeg';
  const nextUrl = 'https://p16-sign.tiktokcdn.com/second.webp';
  const item = { id: '7701650579310988550', imagePost: { images: [
    { imageURL: { urlList: [imageUrl] } }, { imageURL: { urlList: [nextUrl] } },
  ] } };
  assert.equal(publicPlaybackPage(item, '987654321'), null);
  assert.deepEqual(publicPlaybackPage(item, item.id).photoUrls, [[imageUrl], [nextUrl]]);
});

test('TikTok restricts host and path, removes tracking and preserves same post ID', () => {
  assert.deepEqual(tiktokUrl('https://m.tiktok.com/@name/video/123456?utm_medium=test#abc'),
    { url: 'https://www.tiktok.com/@name/video/123456', id: '123456', kind: 'video' });
  assert.deepEqual(tiktokUrl('https://www.tiktok.com/@name/photo/7701650579310988550?is_from_webapp=1&web_id=123'),
    { url: 'https://www.tiktok.com/@name/photo/7701650579310988550', id: '7701650579310988550', kind: 'photo' });
  assert.equal(tiktokUrl('https://www.tiktok.com/@different/video/123456').id, '123456');
  assert.deepEqual(tiktokUrl('https://vm.tiktok.com/Abc123/?_t=xyz'), { url: 'https://vm.tiktok.com/Abc123/', id: null, kind: null });
  for (const url of ['http://www.tiktok.com/@a/video/123456','https://tiktok.com.evil.example/@a/video/123456',
    'https://www.tiktok.com/@a','https://vt.tiktok.com/non/video/123456','https://www.tiktok.com/@a/video/123456/redirect','https://www.tiktok.com@evil.example/video/123456']) {
    assert.equal(tiktokUrl(url), null);
  }
  assert.throws(() => checkedVideo({ mimetype: 'video/mp4', buffer: Buffer.from('bad') }), /TIKTOK_VIDEO_INVALID/);
  assert.throws(() => checkedVideo({ mimetype: 'video/mp4', buffer: Buffer.alloc(maxVideoBytes + 1) }), /TIKTOK_VIDEO_MP4_REQUIRED/);
});

test('validates one, many and empty venue results and preserves missing fields', () => {
  const a = row('Quán Mì Bếp Thử', 'mì Quảng', '127 Hoàng Diệu, Đà Nẵng', first);
  const b = row('Quán Bún Mẫu', 'bún chả cá', null, second);
  for (const list of [[], [a], [a,b]]) {
    const output = validateIntakeOutput({ restaurants: list }, input, 'discovery');
    const validated = validateExtractionOutput(output, 'source-fixture', input, 12);
    assert.equal(validated.length, list.length);
    if (validated[1]) assert.equal(validated[1].draft.fields.address, null);
  }
  assert.throws(() => validateIntakeOutput({ restaurants: [123] }, input, 'discovery'), /AI_INVALID_OUTPUT/);
  assert.throws(() => validateIntakeOutput({ restaurants: [{ ...a, address: '128 Hoàng Diệu, Đà Nẵng' }] }, input, 'tiktok'), /AI_UNGROUNDED_OUTPUT/);
  const elsewhere = 'Quán Mì Bếp Thử, mì Quảng, 127 Hoàng Diệu, Hà Nội.';
  const other = row('Quán Mì Bếp Thử','mì Quảng','127 Hoàng Diệu, Hà Nội',elsewhere);
  assert.deepEqual(validateIntakeOutput({ restaurants: [other] }, { segments: { article_1: elsewhere } }, 'discovery').candidates, []);
  assert.equal(relevantArticle('Ẩm thực Đà Nẵng', first, { dishes: [], areas: [] }), true);
  assert.equal(relevantArticle('Văn hóa Hà Nội', 'Mưa lớn và xe cộ', { dishes: [], areas: [] }), false);
  assert.ok(articleSections((first + '\n').repeat(400)).every((text) => text.length <= 6200));
});

test('only known Gemini errors fall back in AUTO, only daily or zero quotas pause until reset', () => {
  assert.equal(canFallBack('AI_PROVIDER_DAILY_QUOTA'), true);
  assert.equal(canFallBack('AI_TIMEOUT'), true);
  assert.equal(canFallBack('AI_UNGROUNDED_OUTPUT'), false);
  assert.equal(pausedForQuota('AI_PROVIDER_QUOTA_ZERO'), true);
  assert.equal(pausedForQuota('AI_PROVIDER_MINUTE_LIMIT'), false);
  assert.equal(serverEndpoint('http://127.0.0.1:11434'), 'http://127.0.0.1:11434');
  assert.equal(serverEndpoint('http://remote.example.org'), null);
});

test('authorized website reads respect robots, forbidden sources and retry delay', async () => {
  const fake = new WebsiteProvider(new ConfigService({}));
  const scope = (url) => Boolean(sourceFor(url, [source]));
  const response = (status, overrides = {}) => ({ status, contentType: 'text/plain', text: '', ...overrides });
  fake.get = async (url) => url.pathname === '/robots.txt' ? response(200, { text: 'User-agent: *\nDisallow: /private' })
    : response(429, { retryAfter: '60' });
  await assert.rejects(fake.discoveryPage('https://reviews.example.org/private', scope), { message: 'ROBOTS_DENIED' });
  await assert.rejects(fake.discoveryPage('https://reviews.example.org/article', scope),
    (error) => error instanceof FetchPolicyError && error.retryAfterSeconds === 60);
  fake.get = async (url) => url.pathname === '/robots.txt' ? response(404) : response(403);
  await assert.rejects(fake.discoveryPage('https://reviews.example.org/article', scope), { message: 'ACCESS_DENIED' });
  fake.get = async (url) => url.pathname === '/robots.txt' ? response(404) : response(302, { location: 'https://127.0.0.1/private' });
  await assert.rejects(fake.discoveryPage('https://reviews.example.org/article', scope), { message: 'HOST_NOT_ALLOWED' });
});
