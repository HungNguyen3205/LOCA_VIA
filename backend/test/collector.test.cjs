const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ConfigService } = require('@nestjs/config');
const {
  assessRelevance, cleanText, contentHash, extractionInput, identifyUrl, identity, publicAddress, searchKey,
} = require('../dist/modules/collector/collector-policy');
const { extractWebsite, FetchPolicyError, WebsiteProvider } = require('../dist/modules/collector/website-provider');

const HTML = `<!doctype html><html lang="vi"><head><title>Nguồn thử nghiệm</title>
  <link rel="canonical" href="/bai-viet">
  <meta name="description" content="Món địa phương &amp; văn hóa khu dân cư">
  <meta property="article:published_time" content="2026-11-20T10:00:00+07:00">
  <script type="application/ld+json">{"@type":"Restaurant","name":"[Fixture] Quán thử nghiệm","address":{"addressLocality":"Đà Nẵng"},"review":{"author":"Ignored"}}</script>
  <script>throw new Error('Script must never run')</script></head>
  <body><nav>Bỏ qua phần điều hướng</nav><article><p>Mì Quảng truyền thống.</p><p>Quan sát &amp; ghi chú.</p></article></body></html>`;

test('identifies supported platforms and canonicalizes links without reordering content query parameters', () => {
  const a = identifyUrl('http://m.facebook.com/example/posts/123456789?utm_source=fixture#fragment');
  const b = identifyUrl('https://www.facebook.com/permalink.php?id=456&story_fbid=123456789');
  assert.equal(a.canonicalUrl, 'https://www.facebook.com/example/posts/123456789');
  assert.equal(identity(a), identity(b));
  assert.equal(identifyUrl('https://www.tiktok.com/@fixture/video/123456789?share_app_id=1').externalContentId, '123456789');
  assert.equal(identifyUrl('https://www.example.com/feed').platform, 'rss');
  assert.equal(identifyUrl('https://facebook.com.example.com/?b=2&a=1').canonicalUrl, 'https://facebook.com.example.com/?b=2&a=1');
  assert.equal(identifyUrl('https://facebook.com.example.com/').platform, 'website');
});

test('rejects credentials, unsafe references and non-public IPv4 or IPv6 destinations', () => {
  for (const value of [
    'ftp://example.com', 'https://x:y@example.com', 'https://localhost', 'http://127.0.0.1',
    'http://[::1]', 'https://example.com:444/', 'https://example.com/path?access_token=fixture',
  ]) assert.equal(identifyUrl(value), undefined, value);
  for (const address of ['127.0.0.1', '100.64.0.1', '169.254.169.254', '192.168.0.2', '0.0.0.0',
    '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1', '2001:db8::1', '2002::1']) {
    assert.equal(publicAddress(address), false, address);
  }
  assert.equal(publicAddress('8.8.8.8'), true);
  assert.equal(publicAddress('2606:4700::1111'), true);
});

test('normalizes Vietnamese lookup keys and leaves relevance unknown without sufficient local evidence', () => {
  assert.equal(searchKey('Mỳ Quảng, ĐÀ NẴNG!'), 'mi quang da nang');
  assert.equal(cleanText('  Mì   Quảng\r\nĐà Nẵng '), 'Mì Quảng\nĐà Nẵng');
  assert.equal(contentHash({ cleanedText: 'Mì Quảng A' }), contentHash({ cleanedText: 'mì   quảng a' }));
  assert.equal(assessRelevance({ affordability: 'Giá niêm yết', longstanding: 'Ghi năm mở' }, 'now').score, null);
  const score = assessRelevance({ regionalCuisine: 'Menu ghi Mì Quảng', foodTradition: 'Ghi chép chợ' }, 'now');
  assert.equal(score.score, 45);
  assert.equal(score.classification, 'medium');
  assert.equal(score.missingEvidence.length, 4);
});

test('AI input requires stored content and both permissions within the retention window', () => {
  const source = {
    id: 'id', platform: 'manual', notes: 'Một quan sát được cấp phép', collectedAt: '2026-12-01',
    localRelevance: { evidence: {} },
    rights: { reference: 'unknown', storage: 'allowed', ai: 'allowed', publication: 'restricted' },
  };
  assert.equal(extractionInput(source).aiProcessingAllowed, true);
  assert.equal(extractionInput({ ...source, notes: undefined }), undefined);
  assert.equal(extractionInput({ ...source, rights: { ...source.rights, ai: 'unknown' } }), undefined);
  assert.equal(extractionInput({ ...source, rights: { ...source.rights, retentionUntil: '2000-01-01' } }), undefined);
});

test('extracts authorized HTML, Restaurant JSON-LD and RSS without scripts or reviewer data', () => {
  const html = extractWebsite(HTML, new URL('https://www.example.com/article'), false);
  assert.equal(html.canonicalUrl, 'https://www.example.com/bai-viet');
  assert.equal(html.content.publishedAt, '2026-11-20T03:00:00.000Z');
  assert.equal(html.content.cleanedText, 'Mì Quảng truyền thống.\nQuan sát & ghi chú.');
  assert.deepEqual(html.content.metadata.restaurants, [
    { name: '[Fixture] Quán thử nghiệm', address: { addressLocality: 'Đà Nẵng' } },
  ]);
  assert.equal(html.content.metadata.description, 'Món địa phương & văn hóa khu dân cư');
  const rss = extractWebsite('<rss version="2.0"><channel><title>Bản tin thử</title><item><title>Mì Quảng</title><description><![CDATA[<p>Ghi chú</p><script>ignored</script>]]></description></item></channel></rss>', new URL('https://www.example.com/rss'), true);
  assert.equal(rss.content.cleanedText, 'Mì Quảng\nGhi chú');
  assert.equal(rss.content.metadata.itemCount, 1);
  assert.equal(extractWebsite(HTML.replace('</head>', '<meta name="robots" content="noai"></head>'), new URL('https://www.example.com/'), false).noAi, true);
});

test('website flow enforces the allowlist, checks robots, validates redirects, and propagates timeout and rate-limit results', async () => {
  const provider = new WebsiteProvider(new ConfigService({ COLLECTOR_ALLOWED_HOSTS: 'www.example.com' }));
  const url = 'https://www.example.com/article';
  let requests = [];
  provider.get = async (target) => {
    requests.push(target.pathname);
    return target.pathname === '/robots.txt'
      ? { status: 200, contentType: 'text/plain', text: 'User-agent: *\nDisallow: /blocked' }
      : { status: 200, contentType: 'text/html', text: HTML };
  };
  assert.equal((await provider.collect(url, 'website')).content.title, 'Nguồn thử nghiệm');
  assert.deepEqual(requests, ['/robots.txt', '/article']);
  requests = [];
  await assert.rejects(provider.collect('https://www.example.com/blocked', 'website'), { code: 'ROBOTS_DENIED' });
  assert.deepEqual(requests, ['/robots.txt']);
  provider.get = async (target) => target.pathname === '/robots.txt'
    ? { status: 404, contentType: '', text: '' }
    : { status: 302, contentType: '', text: '', location: 'https://not-allowed.example/other' };
  await assert.rejects(provider.collect(url, 'website'), { code: 'HOST_NOT_ALLOWED' });
  provider.get = async () => { throw new FetchPolicyError('TIMEOUT', true); };
  await assert.rejects(provider.collect(url, 'website'), { code: 'TIMEOUT', retryable: true });
  provider.get = async () => ({ status: 429, contentType: '', text: '' });
  await assert.rejects(provider.collect(url, 'website'), { code: 'RATE_LIMITED', retryable: true });
});
