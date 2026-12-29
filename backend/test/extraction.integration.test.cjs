require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { JwtService } = require('@nestjs/jwt');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/app.module');
const { Db } = require('../dist/database/db.service');
const { PROMPT_VERSION } = require('../dist/modules/extraction/extraction.prompt');
const { single, multi, insufficient, injection, reply } = require('./fixtures/extraction.cjs');

const database = process.env.COLLECTOR_TEST_DATABASE_URL;
const prefix = '/api/admin/data-studio/';
const rights = { reference: 'unknown', storage: 'allowed', ai: 'allowed', publication: 'restricted', basis: 'Fictional extraction fixture' };

async function boot(configured, work) {
  process.env.JWT_SECRET = 'extraction-test-' + randomUUID();
  process.env.NODE_ENV = 'development';
  if (database) process.env.DATABASE_URL = database;
  const requests = [];
  let releaseProvider;
  let providerResponse = 'fixture';
  const provider = createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      requests.push({ path: req.url, body });
      if (releaseProvider) await releaseProvider;
      if (providerResponse === 'limit') { res.writeHead(429).end(); return; }
      if (providerResponse === 'unavailable') { res.writeHead(503).end(); return; }
      if (providerResponse === 'malformed') { res.end('{missing'); return; }
      const text = JSON.parse(body.messages[1].content).segments.body;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply(text)) } }],
        usage: { prompt_tokens: 100, completion_tokens: 50 } }));
    } catch { res.writeHead(500).end(); }
  });
  await new Promise((resolve) => provider.listen(0, '127.0.0.1', resolve));
  process.env.EXTRACTION_AI_BASE_URL = configured ? 'http://127.0.0.1:' + provider.address().port + '/v1' : '';
  process.env.EXTRACTION_AI_MODEL = 'fixture-model';
  process.env.EXTRACTION_AI_API_KEY = 'fixture-key-only';
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(0, '127.0.0.1');
  const base = 'http://127.0.0.1:' + app.getHttpServer().address().port;
  const jwt = app.get(JwtService);
  const key = (id, role) => jwt.sign({ sub: id, role });
  async function request(path, { token, body, method } = {}) {
    const res = await fetch(base + path, { method: method ?? (body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: await res.json(), headers: res.headers };
  }
  try {
    await work({ app, key, request, requests, setProviderResponse: (value) => { providerResponse = value; },
      setProviderWait: (value) => { releaseProvider = value; } });
  } finally {
    await app.close();
    provider.closeAllConnections();
    await new Promise((resolve) => provider.close(resolve));
  }
}

function safeTestDb() {
  assert.match(new URL(database).pathname, /^\/locavia_collector_test(?:_\w+)?$/);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(database).hostname));
}

test('AI capabilities keep keys private and ADMIN protection covers execution and editing', async () => {
  await boot(false, async ({ key, request }) => {
    const viewer = key(randomUUID(), 'USER');
    const admin = key(randomUUID(), 'ADMIN');
    assert.equal((await request(prefix + 'extraction/capabilities')).status, 401);
    assert.equal((await request(prefix + 'extraction/jobs', { token: viewer, body: { sourceId: randomUUID() } })).status, 403);
    assert.equal((await request(prefix + 'extraction/jobs/' + randomUUID() + '/reanalyze', { token: viewer, method: 'POST' })).status, 403);
    assert.equal((await request(prefix + 'extraction/candidates/' + randomUUID(), { token: viewer, method: 'PATCH', body: { draft: {} } })).status, 403);
    const capabilities = await request(prefix + 'extraction/capabilities', { token: admin });
    assert.equal(capabilities.status, 200);
    assert.equal(capabilities.data.configured, false);
    assert.equal(capabilities.data.image, false);
    assert.equal(capabilities.headers.get('cache-control'), 'no-store');
    assert.ok(!JSON.stringify(capabilities.data).includes('fixture-key-only'));
  });
});

test('fixture text to reviewed candidate with real PostgreSQL, concurrency, corrections, retries and rights revocation', { skip: !database }, async () => {
  safeTestDb();
  await boot(true, async ({ app, key, request, requests, setProviderResponse, setProviderWait }) => {
    const db = app.get(Db);
    const createActor = async () => {
      const actor = await db.one("INSERT INTO users (email,password_hash,role) VALUES ($1,'fixture-only','ADMIN') RETURNING id", ['fixture-' + randomUUID() + '@example.test']);
      return key(actor.id, 'ADMIN');
    };
    const token = await createActor();
    const secondAdmin = await createActor();
    const call = async (path, body, method, as = token) => {
      const result = await request(prefix + path, { token: as, body, method });
      return result;
    };
    const save = async (body, permissions = rights) => {
      const result = await call('collector/manual', { platform: 'tiktok', rawText: body + ' ' + randomUUID(), rights: permissions });
      assert.equal(result.status, 201, JSON.stringify(result.data));
      return result.data;
    };
    const denied = await save(single, { ...rights, ai: 'restricted' });
    const restricted = await call('extraction/jobs', { sourceId: denied.id, aiProcessingAllowed: true });
    assert.equal(restricted.status, 403);
    assert.equal(requests.length, 0);

    const source = await save(injection, { ...rights, reference: 'allowed' });
    const address = '09 Phố Kiểm Thử';
    await db.query("INSERT INTO food_places(name,address,location) VALUES($1,$2,ST_SetSRID(ST_MakePoint(108.22,16.05),4326)::geography)",
      ['Quán Mì Quảng Minh Họa', address]);
    const placesBefore = (await db.one('SELECT count(*)::int AS count FROM food_places')).count;
    let release;
    setProviderWait(new Promise((resolve) => { release = resolve; }));
    const one = call('extraction/jobs', { sourceId: source.id });
    for (let pass = 0; pass < 50 && !requests.length; pass++) {
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    if (!requests.length) { release(); assert.fail('Fixture request did not reach provider'); }
    try {
      const simultaneous = await call('extraction/jobs', { sourceId: source.id });
      assert.equal(simultaneous.status, 201, JSON.stringify(simultaneous.data));
      assert.equal(simultaneous.data.status, 'processing');
      assert.equal(requests.length, 1);
    } finally {
      release();
      setProviderWait(undefined);
    }
    const first = await one;
    assert.equal(first.status, 201, JSON.stringify(first.data));
    assert.equal(first.data.status, 'completed', JSON.stringify(first.data));
    assert.equal(first.data.promptVersion, PROMPT_VERSION);
    assert.equal(first.data.usage.outputTokens, 50);
    const job = first.data;
    const [item] = job.candidates;
    assert.equal(item.localRelevance.classification, 'medium');
    assert.equal(item.normalized.address, '');
    assert.equal(item.original.fields.address, null);
    assert.equal(item.duplicates[0].match, 'potential');
    assert.ok(item.submissionId, 'a completed extraction is sent to review automatically');
    assert.equal(item.canSubmit, false);
    const reviewPath = 'verification/' + item.submissionId;
    const detail = (await call(reviewPath)).data;
    assert.equal(detail.status, 'PENDING');
    assert.ok(detail.sources[0].evidence.length > 0);
    assert.equal(detail.sources[0].claims.address, null);
    const verified = await call(reviewPath + '/fields', {
      revision: detail.revision, field: 'address', decision: 'verified', sourceId: source.id, value: address,
      note: 'Address checked by the fixture reviewer',
    });
    assert.equal(verified.status, 201, JSON.stringify(verified.data));
    assert.equal(verified.data.address, address);
    assert.equal(verified.data.sources[0].claims.address, null);
    assert.equal((await call('extraction/candidates/' + item.id, {
      draft: { fields: {}, menu: [], verificationFields: [] }, expectedEditedAt: null,
    }, 'PATCH')).status, 409);

    const submit = () => call('extraction/jobs/' + job.id + '/submit-review', { ids: [item.id] });
    const [a, b] = await Promise.all([submit(), submit()]);
    assert.equal(a.status, 201, JSON.stringify(a.data));
    assert.equal(b.status, 201);
    assert.equal(a.data[0].submissionId, b.data[0].submissionId);
    const saved = await request('/api/submissions', { token });
    const review = saved.data.find((r) => r.id === a.data[0].submissionId);
    assert.equal(review.status, 'PENDING');
    assert.equal(a.data[0].submissionId, item.submissionId);
    assert.equal(review.payload.draft.fields.address, null);
    assert.equal((await db.one('SELECT count(*)::int AS count FROM food_places')).count, placesBefore);

    await call('collector/sources/' + source.id + '/rights', { ...rights, ai: 'restricted' }, 'PATCH');
    const wiped = await call('extraction/jobs/' + job.id);
    assert.equal(wiped.data.status, 'permission_required');
    assert.deepEqual(wiped.data.candidates, []);
    const redacted = await db.one('SELECT status,payload FROM place_submissions WHERE id=$1', [a.data[0].submissionId]);
    assert.equal(redacted.status, 'HIDDEN');
    assert.equal(redacted.payload.sourceUnavailable, true);

    const multiSource = await save(multi);
    const multiple = await call('extraction/jobs', { sourceId: multiSource.id }, 'POST', secondAdmin);
    assert.equal(multiple.data.candidateCount, 3, JSON.stringify(multiple.data));
    assert.deepEqual(multiple.data.candidates.map((x) => x.original.menu[0].price.minVnd), [25000, 40000, 45000]);
    assert.equal(new Set(multiple.data.candidates.map((x) => x.submissionId)).size, 3);
    assert.ok(multiple.data.candidates.every((x) => x.submissionId));
    // Simulate a completed candidate stored before automatic staging was introduced.
    const inheritedCandidate = multiple.data.candidates[0];
    await db.tx(async (client) => {
      await db.query('UPDATE ai_extraction_candidates SET submission_id=NULL WHERE id=$1', [inheritedCandidate.id], client);
      await db.query("DELETE FROM moderation_logs WHERE target_type='submission' AND target_id=$1", [inheritedCandidate.submissionId], client);
      await db.query('DELETE FROM place_submissions WHERE id=$1', [inheritedCandidate.submissionId], client);
    });
    const [firstList, secondList] = await Promise.all([call('verification'), call('verification')]);
    assert.equal(firstList.status, 200, JSON.stringify(firstList.data));
    assert.equal(secondList.status, 200, JSON.stringify(secondList.data));
    const staged = await db.query("SELECT id,status FROM place_submissions WHERE payload->>'candidateId'=$1", [inheritedCandidate.id]);
    assert.equal(staged.length, 1);
    assert.equal(staged[0].status, 'PENDING');
    assert.ok(firstList.data.some((row) => row.id === staged[0].id));
    assert.ok(secondList.data.some((row) => row.id === staged[0].id));
    const internal = (await call('verification/' + staged[0].id)).data;
    assert.equal(internal.status, 'PENDING');
    assert.ok(internal.name);
    assert.equal(internal.sources[0].available, false);
    assert.ok(internal.sources[0].claims.name);
    assert.ok(internal.sources[0].evidence.length > 0);
    const missing = await save(insufficient);
    const empty = await call('extraction/jobs', { sourceId: missing.id }, 'POST', secondAdmin);
    assert.equal(empty.data.status, 'insufficient');
    const tryAgain = await save(single);
    setProviderResponse('limit');
    const failed = await call('extraction/jobs', { sourceId: tryAgain.id }, 'POST', secondAdmin);
    assert.equal(failed.data.errorCode, 'AI_RATE_LIMITED');
    assert.ok(failed.data.retryable);
    setProviderResponse('fixture');
    const retried = await call('extraction/jobs/' + failed.data.id + '/retry', {}, 'POST', secondAdmin);
    assert.equal(retried.data.attempts, 2);
    assert.equal(retried.data.status, 'completed');
    setProviderResponse('malformed');
    const broken = await save(single);
    const bad = await call('extraction/jobs', { sourceId: broken.id }, 'POST', secondAdmin);
    assert.equal(bad.data.errorCode, 'AI_INVALID_JSON');
    assert.equal(bad.data.manualRetryable, true);
    assert.equal(bad.data.candidates.length, 0);
    const lookedUp = await call('extraction/jobs?sourceId=' + tryAgain.id, undefined, 'GET', secondAdmin);
    assert.equal(lookedUp.data.length, 1);

    const unavailableSource = await save(single);
    setProviderResponse('unavailable');
    const unavailable = await call('extraction/jobs', { sourceId: unavailableSource.id });
    const unavailablePath = 'extraction/jobs/' + unavailable.data.id;
    assert.equal(unavailable.data.errorCode, 'AI_PROVIDER_ERROR');
    assert.equal(unavailable.data.canReanalyze, false);
    const exhausted = await call(unavailablePath + '/retry', {}, 'POST');
    assert.equal(exhausted.data.attempts, 2);
    assert.equal(exhausted.data.retryable, false);
    assert.equal(exhausted.data.canReanalyze, true);
    const requestsBeforeRefresh = requests.length;
    assert.equal((await call(unavailablePath)).data.errorCode, 'AI_PROVIDER_ERROR');
    assert.equal(requests.length, requestsBeforeRefresh);
    assert.equal((await call(unavailablePath + '/retry', {}, 'POST')).status, 409);

    const reanalyze = () => call(unavailablePath + '/reanalyze', {}, 'POST');
    const [newRun, duplicateRun] = await Promise.all([reanalyze(), reanalyze()]);
    assert.equal(newRun.status, 201);
    assert.equal(duplicateRun.status, 201);
    assert.notEqual(newRun.data.id, unavailable.data.id);
    assert.equal(duplicateRun.data.id, newRun.data.id);
    assert.equal(requests.length, requestsBeforeRefresh + 1);
    const newPath = 'extraction/jobs/' + newRun.data.id;
    const newFailure = await call(newPath);
    assert.equal(newFailure.data.attempts, 1);
    assert.equal(newFailure.data.retryable, true);
    setProviderResponse('fixture');
    const recovered = await call(newPath + '/retry', {}, 'POST');
    assert.equal(recovered.data.status, 'completed', JSON.stringify(recovered.data));
    assert.equal(recovered.data.attempts, 2);
    assert.equal((await call(unavailablePath)).data.errorCode, 'AI_PROVIDER_ERROR');
    const requestsBeforeReuse = requests.length;
    const latest = await call('extraction/jobs', { sourceId: unavailableSource.id });
    assert.equal(latest.data.id, recovered.data.id);
    assert.equal(requests.length, requestsBeforeReuse);

    assert.equal(requests.every((item) => item.path === '/v1/chat/completions' && !item.body.tools), true);
  });
});
