require('reflect-metadata');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomUUID } = require('node:crypto');
const { NestFactory } = require('@nestjs/core');
const { JwtService } = require('@nestjs/jwt');
const { ValidationPipe } = require('@nestjs/common');
const { CollectorController } = require('../dist/modules/collector/collector.controller');
const { AppModule } = require('../dist/app.module');
const { Db } = require('../dist/database/db.service');
const { WebsiteProvider, FetchPolicyError } = require('../dist/modules/collector/website-provider');

const db = process.env.COLLECTOR_TEST_DATABASE_URL;
const runKey = randomUUID().replaceAll('-', '');
// JWT thật do backend ký (cùng cơ chế đăng nhập) – đặt lại sau mỗi lần khởi động app
let token = '';
let userToken = '';
const basePath = '/api/admin/data-studio/collector';

async function boot(environment, work) {
  process.env.NODE_ENV = environment;
  process.env.JWT_SECRET = 'collector-test-secret-' + runKey;
  process.env.COLLECTOR_ALLOWED_HOSTS = 'www.example.com';
  if (db) process.env.DATABASE_URL = db;
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const jwt = app.get(JwtService);
  token = jwt.sign({ sub: randomUUID(), role: 'ADMIN' });
  userToken = jwt.sign({ sub: randomUUID(), role: 'USER' });
  await app.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
  try { await work(app, base); } finally { await app.close(); }
}

const rights = {
  reference: 'allowed', storage: 'allowed', ai: 'unknown', publication: 'restricted',
  basis: 'Synthetic test data supplied by the test suite',
};
const capture = (base, path, payload, method = payload ? 'POST' : 'GET', key = token) => fetch(base + basePath + path, {
  method, headers: { 'content-type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
  body: payload ? JSON.stringify(payload) : undefined,
});
async function json(response, expected = 200) {
  const data = await response.json();
  assert.equal(response.status, expected, JSON.stringify(data));
  return data;
}

test('collector routes use the shared login + ADMIN role', async () => {
  assert.ok(CollectorController);
  await boot('production', async (_app, base) => {
    for (const key of ['', 'incorrect']) await json(await capture(base, '/providers', undefined, 'GET', key), 401);
    await json(await capture(base, '/providers', undefined, 'GET', userToken), 403);
    await json(await capture(base, '/manual', { rights, rawText: 'fixture' }, 'POST', ''), 401);
    const ok = await capture(base, '/providers', undefined, 'GET', token);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(base + '/api/health')).status, 200);
    assert.equal((await fetch(base + '/api/auth/me')).status, 401);
  });
});

test('manual persistence, batch confirmation, job lifecycle, policy, and Task 01 import smoke test', { skip: !db }, async () => {
  const parsedDb = new URL(db);
  assert.match(parsedDb.pathname, /^\/locavia_collector_test(?:_\w+)?$/);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(parsedDb.hostname));
  let sourceId;
  await boot('development', async (app, base) => {
    await json(await capture(base, '/providers', undefined, 'GET', 'incorrect'), 401);
    await json(await capture(base, '/providers', undefined, 'GET', userToken), 403);
    const providers = await json(await capture(base, '/providers'));
    assert.equal(providers.find((item) => item.id === 'facebook').status, 'manual_only');
    assert.equal(providers.find((item) => item.id === 'tiktok').status, 'manual_only');
    assert.equal(providers.find((item) => item.id === 'website').status, 'available');
    // Nhập dữ liệu chỉ dành cho ADMIN
    assert.equal((await fetch(base + '/api/imports/dry-run', { method: 'POST' })).status, 401);
    const importPreview = await fetch(base + '/api/imports/dry-run', {
      method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ fileName: 'fixture.json', fileType: 'json', content: '[{"name":"[Fixture] Mì Quảng","address":"[Fixture]"}]' }),
    });
    const imported = await json(importPreview, 200);
    assert.equal(imported.totalRows, 1);

    const keywordPayload = { text: 'Từ khóa thử ' + runKey, group: 'area', area: 'Chợ Cồn', category: 'mi-quang' };
    const keyword = await json(await capture(base, '/keywords', keywordPayload), 201);
    await json(await capture(base, '/keywords/' + keyword.id, { ...keywordPayload, active: false }, 'PATCH'));
    await json(await capture(base, '/keywords/' + keyword.id, { ...keywordPayload, active: true }, 'PATCH'));
    const fbUrl = 'https://www.facebook.com/fixture/' + runKey;
    const payload = {
      url: fbUrl + '?utm_source=fixture', title: '[Fixture] Mì Quảng', rawText: 'Mì Quảng thử nghiệm ' + runKey,
      pageReference: 'Trang thử nghiệm', placeNames: ['[Fixture] Quán'], dishes: ['Mì Quảng'],
      rights, keywordIds: [keyword.id],
      evidence: { regionalCuisine: 'Menu ghi Mì Quảng', localOwnership: 'Ghi nhận vận hành gia đình' },
    };
    const results = await Promise.all(Array.from({ length: 4 }, () => capture(base, '/manual', payload).then((response) => json(response, 201))));
    assert.equal(new Set(results.map((item) => item.id)).size, 1);
    sourceId = results[0].id;
    assert.equal(results[0].platform, 'facebook');
    assert.equal(results[0].localRelevance.score, 50);
    const matchByHash = await json(await capture(base, '/manual', { ...payload, url: fbUrl + '-new' }), 201);
    assert.equal(matchByHash.id, sourceId);
    assert.equal(results[0].rights.publication, 'restricted');
    await json(await capture(base, '/sources/' + sourceId + '/ai-input'), 403);
    await json(await capture(base, '/sources/' + sourceId + '/rights', { ...rights, ai: 'allowed' }, 'PATCH'));
    const ai = await json(await capture(base, '/sources/' + sourceId + '/ai-input'));
    assert.equal(ai.cleanedText, payload.rawText);
    assert.equal((await json(await capture(base, '/sources?aiReady=true&rights=allowed&q=' + runKey + '&keyword=' + keyword.id))).items.length, 1);
    const keywords = await json(await capture(base, '/keywords'));
    assert.equal(keywords.find((item) => item.id === keyword.id).sourceCount, 1);

    const tiktok = await json(await capture(base, '/manual', {
      url: 'https://www.tiktok.com/@fixture/video/' + Date.now(), transcript: 'Bản chép lời thử nghiệm ' + runKey,
      rawText: 'Caption thử nghiệm #miquang', priceNotes: 'Giá minh họa, không dùng làm dữ liệu quán',
      rights,
    }), 201);
    assert.equal(tiktok.platform, 'tiktok');
    assert.deepEqual(tiktok.hashtags, ['#miquang']);
    assert.equal(tiktok.localRelevance.classification, 'unknown');

    await json(await capture(base, '/manual', { rawText: 'No external credentials', rights: { ...rights, storage: 'unknown' } }), 403);
    const website = app.get(WebsiteProvider);
    let calls = 0;
    website.get = async (url) => {
      calls++;
      if (url.pathname === '/robots.txt') return { status: 404, contentType: '', text: '' };
      if (url.pathname.includes('timeout')) throw new FetchPolicyError('TIMEOUT', true);
      return { status: 200, contentType: 'text/html', robots: 'noai', text: '<title>Fixture</title><article>Mì Quảng ' + runKey + '</article>' };
    };
    const pageUrl = 'https://www.example.com/page-' + runKey;
    const timeoutUrl = 'https://www.example.com/timeout-' + runKey;
    const otherUrl = 'https://not-allowed.example/item-' + runKey;
    const secondFb = 'https://www.facebook.com/another/' + runKey;
    const batch = {
      urls: [pageUrl, pageUrl + '?utm_source=test', 'incorrect', timeoutUrl, otherUrl, secondFb].join('\n'),
      automatic: true, rights,
    };
    const preview = await json(await capture(base, '/preview', batch), 201);
    assert.equal(calls, 0);
    assert.equal(preview.total, 6);
    assert.equal(preview.invalid, 1);
    assert.equal(preview.duplicate, 1);
    assert.equal(preview.manual, 1);
    assert.equal(preview.automatic, 2);
    await json(await capture(base, '/preview', { ...batch, urls: Array(31).fill(pageUrl).join('\n') }), 400);
    await json(await capture(base, '/confirm', { ...batch, token: 'a'.repeat(64) }), 400);
    const confirmation = { ...batch, token: preview.token };
    const [jobs, again] = await Promise.all([1, 2].map(() => capture(base, '/confirm', confirmation).then((res) => json(res, 201))));
    assert.deepEqual(jobs.map((job) => job.id), again.map((job) => job.id));
    assert.equal(calls, 0);
    assert.deepEqual(jobs.map((job) => job.status), ['queued', 'queued', 'permission_required', 'requires_manual_input']);
    const collected = await json(await capture(base, '/jobs/' + jobs[0].id + '/run', {}), 201);
    assert.equal(collected.status, 'collected');
    assert.equal(collected.attempts, 1);
    assert.equal(calls, 2);
    const reviewed = await json(await capture(base, '/sources/' + collected.sourceId + '/relevance', {
      regionalCuisine: 'Mì Quảng có trong bài', foodTradition: 'Nguồn thử mô tả món truyền thống',
    }, 'PATCH'));
    assert.equal(reviewed.localRelevance.classification, 'medium');
    await json(await capture(base, '/sources/' + collected.sourceId + '/rights', { ...rights, ai: 'allowed' }, 'PATCH'), 403);
    let timeout;
    const pool = app.get(Db);
    for (let attempt = 1; attempt <= 3; attempt++) {
      timeout = await json(await capture(base, '/jobs/' + jobs[1].id + '/run', {}), 201);
      assert.equal(timeout.status, 'failed');
      assert.equal(timeout.errorCode, 'TIMEOUT');
      assert.equal(timeout.attempts, attempt);
      if (attempt < 3) {
        await json(await capture(base, '/jobs/' + jobs[1].id + '/run', {}), 409);
        await pool.query("UPDATE collector_jobs SET updated_at=now()-interval '10 seconds' WHERE id=$1", [timeout.id]);
      }
    }
    assert.equal(timeout.canRetry, false);
    const cancelled = await json(await capture(base, '/jobs/' + jobs[2].id + '/cancel', {}), 201);
    assert.equal(cancelled.status, 'cancelled');
    const completed = await json(await capture(base, '/manual', { ...payload, url: secondFb, rawText: 'Bổ sung ' + runKey }), 201);
    assert.equal((await json(await capture(base, '/jobs'))).items.find((job) => job.id === jobs[3].id).sourceId, completed.id);

    const native = await json(await capture(base, '/manual', {
      rawText: 'Ghi nhận tại chỗ ' + runKey, rights: { ...rights, reference: 'unknown' },
    }), 201);
    assert.equal(native.platform, 'manual');
    const retention = new Date(Date.now() + 60000).toISOString();
    const retained = await json(await capture(base, '/manual', {
      rawText: 'Lưu có thời hạn ' + runKey, rights: { ...rights, retentionUntil: retention },
    }), 201);
    await pool.query("UPDATE collector_sources SET document=jsonb_set(document,'{rights,retentionUntil}',to_jsonb('2000-01-01T00:00:00Z'::text)) WHERE id=$1", [retained.id]);
    assert.equal((await json(await capture(base, '/sources/' + retained.id))).cleanedText, undefined);
  });

  await boot('development', async (_app, base) => {
    const reopened = await json(await capture(base, '/sources/' + sourceId));
    assert.equal(reopened.platform, 'facebook');
    assert.ok(reopened.aiReady);
    const redacted = await json(await capture(base, '/sources/' + sourceId + '/rights', {
      ...rights, storage: 'restricted', reference: 'restricted', ai: 'restricted',
    }, 'PATCH'));
    assert.equal(redacted.cleanedText, undefined);
    assert.equal(redacted.canonicalUrl, undefined);
    assert.equal(redacted.aiReady, false);
    await json(await capture(base, '/sources/' + sourceId + '/ai-input'), 403);
  });
});
