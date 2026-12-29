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
const { IntakeService } = require('../dist/modules/intake/intake.service');
const { WebsiteProvider } = require('../dist/modules/collector/website-provider');
const { TikTokEmbedProvider } = require('../dist/modules/intake/tiktok-provider');

const database = process.env.COLLECTOR_TEST_DATABASE_URL;
const path = '/api/admin/data-studio/';
const fixture = 'Quán Mì Kiểm Thử bán mì Quảng ở 127 Hoàng Diệu, Đà Nẵng. Mã mẫu ' + randomUUID() + '.';
const address = '127 Hoàng Diệu, Đà Nẵng';
function result(segments) {
  const [segment, excerpt] = Object.entries(segments).find(([_, text]) => text.includes('Quán Mì Kiểm Thử')) ?? [];
  const dish = excerpt?.includes('mì Quảng') ? 'mì Quảng' : null;
  const addressQuote = excerpt?.includes('Ảnh 2: Địa chỉ: ' + address) ? 'Ảnh 2: Địa chỉ: ' + address : address;
  return { restaurants: !excerpt ? [] : [{
    restaurant_name: 'Quán Mì Kiểm Thử', food_names: dish ? [dish] : [], address,
    evidence: { restaurant_name: 'Quán Mì Kiểm Thử', food_names: dish, address: addressQuote },
    anchor: { segment, excerpt }, missing_fields: dish ? [] : ['food_names'],
  }] };
}

test('TikTok and discovery use PostgreSQL queue, shared review, fallback and restart recovery', { skip: !database, timeout: 35000 }, async () => {
  const target = new URL(database);
  assert.match(target.pathname, /^\/locavia_collector_test(?:_\w+)?$/);
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(target.hostname));
  const current = new Set();
  const host = 'fixture-' + randomUUID().slice(0,8) + '.example.org';
  let localCalls = 0, searchCalls = 0, geminiCalls = 0;
  let geminiQuota = false;
  let uploadedVideoCalls = 0;
  let videoNeedingUpload = '';
  const videoWithoutMetadata = String(Date.now()) + '9';
  let emptyMetadataRequests = 0;
  const autoVideoId = String(Date.now()) + '8';
  const autoVideoCaption = 'Mô tả công khai kiểm thử video';
  const photoId = String(Date.now()) + '7';
  const gatedPhotoId = String(Date.now()) + '6';
  let photoCalls = 0;
  let interactivePhotoCalls = 0;
  let browserVideo;
  const submittedTitle = 'Tiêu đề video thử nghiệm ở ' + address;
  const mediaTitle = 'Tiêu đề video tải lên ở ' + address;
  const videoTranscript = fixture.replace(' ở ' + address, '');
  const receivedTitles = new Set();
  const provider = createServer(async (req, res) => {
    try {
      res.setHeader('content-type','application/json');
      if (req.url.startsWith('/search?')) {
        searchCalls++;
        res.end(JSON.stringify({ results: [{ url: 'https://' + host + '/review?utm_medium=fixture' },
          { url: 'https://www.facebook.com/story' }] }));
        return;
      }
      assert.equal(req.url, '/api/chat');
      localCalls++;
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const data = JSON.parse(Buffer.concat(chunks));
      assert.equal(data.stream, false);
      assert.ok(data.format.properties.restaurants);
      res.end(JSON.stringify({ done: true, message: { content: JSON.stringify(result(JSON.parse(data.messages[1].content).segments)) },
        prompt_eval_count: 110, eval_count: 55 }));
    } catch { res.writeHead(500).end(); }
  });
  await new Promise((resolve) => provider.listen(0, '127.0.0.1', resolve));
  const local = 'http://127.0.0.1:' + provider.address().port;
  Object.assign(process.env, { DATABASE_URL: database, JWT_SECRET: 'intake-fixture-' + randomUUID(),
    AUTO_DISCOVERY_ENABLED: 'true', SEARXNG_BASE_URL: local, OLLAMA_BASE_URL: local, OLLAMA_MODEL: 'intake-fixture',
    GEMINI_API_KEY: 'fixture-key-never-sent', GEMINI_MODEL: 'gemini-fixture-flash-lite', GEMINI_FREE_TIER_CONFIRMED: 'true' });
  const nativeFetch = global.fetch;
  global.fetch = async (url, options) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return nativeFetch(url, options);
    geminiCalls++;
    assert.match(String(url), /gemini-fixture-flash-lite:generateContent$/);
    if (geminiQuota) return Response.json({ error: { details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
      violations: [{ quotaId: 'RequestsPerDay' }] }] } }, { status: 429 });
    const request = JSON.parse(options.body);
    const parts = request.contents[0].parts;
    const images = parts.filter((part) => part.inlineData?.mimeType.startsWith('image/'));
    if (images.length) {
      photoCalls++;
      assert.equal(images.length, 2);
      assert.equal(parts[1].text, 'Ảnh 1');
      assert.equal(parts[3].text, 'Ảnh 2');
      assert.equal(images[0].inlineData.mimeType, 'image/jpeg');
      assert.equal(images[1].inlineData.mimeType, 'image/png');
      return Response.json({ candidates: [{ finishReason:'STOP', content:{parts:[{text:JSON.stringify({slides:[
        {index:2,text:'Địa chỉ: ' + address}, {index:1,text:'Quán Mì Kiểm Thử bán mì Quảng'},
      ]})}]} }] });
    }
    if (parts[0].inlineData) {
      uploadedVideoCalls++;
      assert.equal(request.contents[0].parts[0].inlineData.mimeType, 'video/mp4');
      const title = JSON.parse(request.contents[0].parts[1].text).videoTitle;
      assert.ok([mediaTitle, autoVideoCaption].includes(title));
      const transcript = title === autoVideoCaption ? fixture : videoTranscript;
      return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ transcript }) }] } }] });
    }
    const segments = JSON.parse(request.contents[0].parts[0].text).segments;
    receivedTitles.add(segments.title);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(result(segments)) }] } }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } });
  };
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const tiktok = app.get(TikTokEmbedProvider);
  Object.defineProperty(tiktok, 'interactiveVerification', { get: () => true });
  tiktok.playback = async (url, interactive) => {
    if (url.endsWith(autoVideoId) && browserVideo) return { video: browserVideo, metadata: { title: autoVideoCaption } };
    if (url.endsWith(gatedPhotoId) && interactive) interactivePhotoCalls++;
    if (url.endsWith(photoId) || (url.endsWith(gatedPhotoId) && interactive)) return { metadata: { title: 'Bài ảnh thử nghiệm' }, photos: [
      { index: 1, mimeType: 'image/jpeg', buffer: Buffer.from([255, 216, 255, 217]) },
      { index: 2, mimeType: 'image/png', buffer: Buffer.from([137,80,78,71,13,10,26,10]) },
    ] };
    if (url.endsWith(gatedPhotoId)) return { metadata: { title: '' }, verificationRequired: true };
    return null;
  };
  app.get(TikTokEmbedProvider).metadata = async (url) => {
    if (url.endsWith(videoWithoutMetadata)) {
      emptyMetadataRequests++;
      return { title: '' };
    }
    if (videoNeedingUpload && url.endsWith(videoNeedingUpload)) return { title: '', author: 'fixture-creator' };
    return { title: videoTranscript, description: videoTranscript, author: 'fixture-creator' };
  };
  app.get(WebsiteProvider).discoveryPage = async (url, allowed, index) => {
    assert.equal(allowed(url), true);
    current.add(url);
    if (index) return { url, xml: '<rss><channel><item><link>/review</link></item></channel></rss>', sitemaps: [] };
    return { canonicalUrl: url, noAi: false, content: { title: 'Quán ăn Đà Nẵng', cleanedText: fixture } };
  };
  await app.listen(0, '127.0.0.1');
  const service = app.get(IntakeService);
  clearInterval(service.timer);
  const db = app.get(Db);
  const http = 'http://127.0.0.1:' + app.getHttpServer().address().port + path;
  const actor = await db.one("INSERT INTO users(email,password_hash,role) VALUES($1,'fixture','ADMIN') RETURNING id",
    [randomUUID() + '@example.test']);
  const jwt = app.get(JwtService);
  const admin = jwt.sign({ sub: actor.id, role: 'ADMIN' });
  const user = jwt.sign({ sub: actor.id, role: 'USER' });
  const api = async (endpoint, { method = 'GET', token = admin, data } = {}) => {
    const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) };
    const response = await fetch(http + endpoint, { method, headers, body: data ? JSON.stringify(data) : undefined });
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
  const tick = async () => { await service.tick(); await Promise.allSettled(service.pending); };
  const view = async (id) => {
    const res = await api('intake/runs/' + id);
    assert.equal(res.status, 200, JSON.stringify(res.data));
    return res.data;
  };
  try {
    await db.query("DELETE FROM studio_intake_provider_limits WHERE provider='gemini'");
    assert.equal((await api('intake/tiktok', { token: null })).status, 401);
    assert.equal((await api('intake/discovery', { token: user })).status, 403);
    const cfg = (await api('intake/discovery')).data.settings;
    const { nextAt: _nextAt, ...editable } = cfg;
    assert.equal((await api('intake/discovery/settings', { method: 'PATCH', data: { ...editable, queries: 1, provider: 'auto',
      sources: [{ host, enabled: true, cloud: true, basis: 'Synthetic test feed', indexes: ['https://' + host + '/rss'] }] } })).status, 200);
    const batchLink = 'https://www.tiktok.com/@video-fixture/video/' + String(Date.now());
    const batch = (await api('intake/tiktok', { method: 'POST', data: {
      links: batchLink + '\n\n' + batchLink + '\nhttps://example.test',
      titles: [' ' + submittedTitle + ' ', 'Blank link title', 'Duplicate title', 'Invalid link title'],
      basis: 'Own synthetic video fixture',
    } })).data;
    assert.deepEqual(batch.invalid, [4]);
    assert.equal(batch.duplicates, 1);
    const initial = await view(batch.id);
    const jobId = initial.jobs[0].id;
    assert.equal(initial.jobs[0].payload.title, submittedTitle);
    await db.query("UPDATE studio_collection_queue SET state='running',attempts=1,started_at=now()-interval '8 minutes' WHERE id=$1", [jobId]);
    await tick();
    const video = (await view(batch.id)).jobs[0];
    assert.equal(video.result_code, 'READY_FOR_REVIEW', JSON.stringify(video));
    assert.equal(video.attempts, 2);
    assert.equal(video.payload.title, submittedTitle);
    assert.ok(receivedTitles.has(submittedTitle));
    assert.equal(geminiCalls, 1);
    assert.equal(video.reviews.length, 1);
    const candidate = video.reviews[0].id;
    const stage = 'intake/jobs/' + video.id + '/candidates/' + candidate;
    const lookup = await api('intake/jobs/' + video.id + '/candidates');
    assert.equal(lookup.data.candidates[0].original.fields.address, address);
    assert.equal(video.reviews[0].status, 'PENDING');
    assert.ok(video.reviews[0].submissionId);
    const [one, two] = await Promise.all([api(stage, { method: 'POST', data: { action: 'review' } }),
      api(stage, { method: 'POST', data: { action: 'review' } })]);
    assert.ok(one.data.submissionId, JSON.stringify(one));
    assert.equal(one.data.submissionId, two.data.submissionId);
    assert.equal(one.data.submissionId, video.reviews[0].submissionId);
    const casePath = 'verification/' + one.data.submissionId;
    const foodCase = (await api(casePath)).data;
    assert.equal((await api(casePath + '/decision', { method: 'POST',
      data: { decision: 'approve', revision: foodCase.revision, note: 'Fields still unverified' } })).status, 409);
    for (const [field, value] of [['name','Quán Mì Kiểm Thử'],['address',address],['coordinates',{ lat: 16.05, lng: 108.21 }]]) {
      const detail = (await api(casePath)).data;
      const verified = await api(casePath + '/fields', { method: 'POST', data: { field, value, decision: 'verified',
        revision: detail.revision, sourceId: lookup.data.sourceId, note: 'Verified synthetic data in fixture' } });
      assert.equal(verified.status, 201, JSON.stringify(verified.data));
    }
    const verified = (await api(casePath)).data;
    assert.equal((await api(casePath + '/decision', { method: 'POST',
      data: { decision: 'approve', revision: verified.revision, note: 'Synthetic fixture privately approved' } })).status, 201);
    assert.equal((await api('intake/runs/' + batch.id + '/action', { method: 'POST', data: { action: 'close' } })).status, 201);
    const again = (await api('intake/tiktok', { method: 'POST', data: { links: batchLink, basis: 'Own synthetic video fixture' } })).data;
    await tick();
    const duplicate = (await view(again.id)).jobs[0];
    assert.equal(duplicate.result_code, 'TIKTOK_DUPLICATE');
    assert.deepEqual(duplicate.originalJob, { id: video.id, runId: batch.id });
    assert.equal(geminiCalls, 1);

    videoNeedingUpload = String(Date.now());
    const mediaBatch = (await api('intake/tiktok', { method: 'POST', data: {
      links: 'https://www.tiktok.com/@video-fixture/video/' + videoNeedingUpload, titles: [mediaTitle], basis: 'Own synthetic video fixture',
    } })).data;
    await tick();
    const mediaJob = (await view(mediaBatch.id)).jobs[0];
    assert.equal(mediaJob.result_code, 'TIKTOK_VIDEO_NEEDED');
    const mp4Box = (type, bytes) => {
      const size = Buffer.alloc(4);
      size.writeUInt32BE(bytes.length + 8);
      return Buffer.concat([size, Buffer.from(type), bytes]);
    };
    const duration = Buffer.alloc(20);
    duration.writeUInt32BE(1000, 12);
    duration.writeUInt32BE(1000, 16);
    const handler = Buffer.concat([Buffer.alloc(8), Buffer.from('vide')]);
    const mp4 = Buffer.concat([mp4Box('ftyp', Buffer.from('isom')), mp4Box('mdat', Buffer.from([1,2,3])),
      mp4Box('moov', Buffer.concat([mp4Box('mvhd', duration), mp4Box('trak',
        mp4Box('mdia', Buffer.concat([mp4Box('mdhd', duration), mp4Box('hdlr', handler)])))]))]);
    browserVideo = mp4;
    const upload = new FormData();
    upload.append('video', new Blob([mp4], { type: 'video/mp4' }), 'fixture.mp4');
    upload.append('confirmed', 'true');
    const uploaded = await fetch(http + 'intake/jobs/' + mediaJob.id + '/video',
      { method: 'POST', headers: { Authorization: 'Bearer ' + admin }, body: upload });
    assert.equal(uploaded.status, 201, JSON.stringify(await uploaded.json()));
    await tick();
    const afterUpload = (await view(mediaBatch.id)).jobs[0];
    assert.equal(afterUpload.result_code, 'READY_FOR_REVIEW', JSON.stringify(afterUpload));
    assert.equal(uploadedVideoCalls, 1);
    const mediaExtraction = (await api('intake/jobs/' + afterUpload.id + '/candidates')).data;
    assert.equal(mediaExtraction.candidates[0].original.fields.address, address);
    assert.equal(mediaExtraction.candidates[0].original.fields.name, 'Quán Mì Kiểm Thử');
    assert.equal((await db.one('SELECT payload FROM studio_collection_queue WHERE id=$1', [mediaJob.id])).payload.transcript, undefined);
    const uploadedCasePath = 'verification/' + afterUpload.reviews[0].submissionId;
    const uploadedCase = (await api(uploadedCasePath)).data;
    assert.equal(uploadedCase.status, 'PENDING');
    assert.equal((await api(uploadedCasePath + '/decision', { method: 'POST', data: {
      revision: uploadedCase.revision, decision: 'reject', note: 'Synthetic video rejection fixture',
    } })).status, 201);
    assert.equal((await view(mediaBatch.id)).jobs[0].reviews[0].status, 'REJECTED');
    geminiQuota = true;
    const discovery = (await api('intake/discovery', { method: 'POST' })).data;
    const control = 'intake/runs/' + discovery.id + '/action';
    assert.equal((await api(control, { method: 'POST', data: { action: 'pause' } })).status, 201);
    await tick();
    assert.ok((await view(discovery.id)).jobs.every((job) => job.state === 'queued'));
    assert.equal((await api(control, { method: 'POST', data: { action: 'resume' } })).status, 201);
    for (let i = 0; i < 5; i++) await tick();
    const discovered = await view(discovery.id);
    const article = discovered.jobs.find((job) => job.kind === 'discovery-article');
    assert.equal(article.result_code, 'READY_FOR_REVIEW', JSON.stringify(discovered));
    assert.equal(article.reviews[0].status, 'PENDING');
    assert.equal(article.suspected, 1);
    const discoveryCandidates = (await api('intake/jobs/' + article.id + '/candidates')).data.candidates;
    assert.ok(discoveryCandidates[0].matches.some((match) => match.id === one.data.submissionId && match.comparison === 'strong'));
    assert.ok(searchCalls >= 1 && localCalls === 1 && geminiCalls === 5);
    assert.ok(discovered.cooldown?.reason === 'AI_PROVIDER_DAILY_QUOTA');
    assert.equal([...current].filter((url) => url.endsWith('/review')).length, 1);
    assert.equal(await db.one("SELECT 1 FROM food_places WHERE name='Quán Mì Kiểm Thử'"), null);
    const discoveredCase = 'verification/' + article.reviews[0].submissionId;
    const detail = (await api(discoveredCase)).data;
    assert.equal((await api(discoveredCase + '/decision', { method: 'POST', data: {
      revision: detail.revision, decision: 'reject', note: 'Synthetic rejection fixture' } })).status, 201);
    assert.equal((await view(discovery.id)).jobs.find((job) => job.id === article.id).reviews[0].status, 'REJECTED');
    assert.ok(article.payload.metrics.aiMs >= 0 && article.payload.metrics.fetchMs >= 0);
    const activeSettings = (await api('intake/discovery')).data.settings;
    const { nextAt: _scheduledAt, ...schedule } = activeSettings;
    assert.equal((await api('intake/discovery/settings', { method: 'PATCH', data: { ...schedule, enabled: true, provider: 'local' } })).status, 200);
    await db.query("UPDATE studio_discovery_settings SET next_at=now()-interval '1 minute' WHERE id");
    await tick();
    const scheduled = (await api('intake/discovery')).data;
    assert.notEqual(scheduled.runs[0].id, discovery.id);
    assert.equal(scheduled.runs[0].state, 'active');
    assert.ok(Date.parse(scheduled.settings.nextAt) > Date.now());
    assert.equal((await api('intake/runs/' + scheduled.runs[0].id + '/action', { method: 'POST', data: { action: 'stop' } })).status, 201);
    assert.equal((await api('intake/discovery')).data.settings.enabled, false);

    geminiQuota = false;
    await db.query("DELETE FROM studio_intake_provider_limits WHERE provider='gemini'");
    const callsBeforeText = geminiCalls;
    const textBatch = await api('intake/tiktok', { method: 'POST', data: {
      links: 'https://www.tiktok.com/@video-fixture/video/' + videoWithoutMetadata, basis: 'Own synthetic video fixture',
    } });
    assert.equal(textBatch.status, 201, JSON.stringify(textBatch.data));
    await tick();
    const blocked = (await view(textBatch.data.id)).jobs[0];
    assert.equal(blocked.result_code, 'TIKTOK_METADATA_UNAVAILABLE');
    assert.equal(geminiCalls, callsBeforeText);
    assert.equal(emptyMetadataRequests, 1);
    const repeatTextBatch = await api('intake/tiktok', { method: 'POST', data: {
      links: 'https://www.tiktok.com/@video-fixture/video/' + videoWithoutMetadata, basis: 'Own synthetic video fixture',
    } });
    await tick();
    const repeatTextJob = (await view(repeatTextBatch.data.id)).jobs[0];
    assert.equal(repeatTextJob.result_code, 'TIKTOK_DUPLICATE');
    assert.deepEqual(repeatTextJob.originalJob, { id: blocked.id, runId: textBatch.data.id });
    assert.equal((await view(textBatch.data.id)).jobs[0].result_code, 'TIKTOK_METADATA_UNAVAILABLE');
    const retryPath = 'intake/jobs/' + blocked.id + '/retry';
    const tiktokText = fixture.replace('bán mì Quảng ở', 'ở');
    assert.equal((await api(retryPath, { method: 'POST', token: user, data: { tiktokText } })).status, 403);
    assert.equal((await api(retryPath, { method: 'POST', data: { tiktokText: '    ' } })).status, 400);
    const attempts = await Promise.all([1, 2].map(() => api(retryPath, { method: 'POST', data: { tiktokText } })));
    assert.deepEqual(attempts.map((res) => res.status).sort(), [201,409]);
    assert.equal(attempts.find((res) => res.status === 201).data.id, blocked.id);
    await tick();
    const supplied = (await view(textBatch.data.id)).jobs[0];
    assert.equal(supplied.id, blocked.id);
    assert.equal(supplied.result_code, 'READY_FOR_REVIEW', JSON.stringify(supplied));
    assert.equal(supplied.reviews[0].status, 'PENDING');
    assert.equal(geminiCalls, callsBeforeText + 1);
    assert.equal(emptyMetadataRequests, 1);
    const {payload} = await db.one('SELECT payload FROM studio_collection_queue WHERE id=$1', [blocked.id]);
    assert.equal(payload.tiktokText, undefined);
    assert.equal(payload.textSupplied, true);
    const fromText = (await api('intake/jobs/' + blocked.id + '/candidates')).data.candidates[0].original;
    assert.equal(fromText.fields.address, address);
    assert.equal(fromText.menu.length, 0);

    const uploadsBeforeLink = uploadedVideoCalls;
    const geminiBeforeMixed = geminiCalls;
    const mixed = await api('intake/tiktok', { method: 'POST', data: {
      links: ['https://www.tiktok.com/@video-fixture/video/' + autoVideoId,
        ...[photoId, gatedPhotoId].map(id => 'https://www.tiktok.com/@fixture/photo/' + id)].join('\n'),
      basis: 'Own synthetic video and photo fixtures',
    } });
    assert.equal(mixed.status, 201, JSON.stringify(mixed.data));
    await tick();
    await tick();
    const mixedJobs = (await view(mixed.data.id)).jobs;
    const fromLink = mixedJobs.find(item => item.payload.videoId === autoVideoId);
    assert.equal(fromLink.result_code, 'READY_FOR_REVIEW', JSON.stringify(fromLink));
    assert.equal(fromLink.reviews[0].status, 'PENDING');
    assert.equal(uploadedVideoCalls, uploadsBeforeLink + 1);
    const linkCandidate = (await api('intake/jobs/' + fromLink.id + '/candidates')).data.candidates[0];
    assert.equal(linkCandidate.original.fields.address, address);
    assert.ok(linkCandidate.evidence.some((e) => e.field === 'address' && e.segment === 'transcript'));

    const album = mixedJobs.find(item => item.payload.videoId === photoId);
    const gated = mixedJobs.find(item => item.payload.videoId === gatedPhotoId);
    assert.equal(album.payload.postKind, 'photo');
    assert.equal(album.payload.metrics.photoCount, 2);
    assert.equal(album.result_code, 'READY_FOR_REVIEW', JSON.stringify(album));
    assert.equal(album.reviews[0].status, 'PENDING');
    assert.equal(gated.result_code, 'TIKTOK_ACCESS_VERIFICATION_REQUIRED');
    assert.equal(gated.extraction_job_id, null);
    assert.equal(photoCalls, 1);
    assert.equal(geminiCalls, geminiBeforeMixed + 4);
    const albumCandidate = (await api('intake/jobs/' + album.id + '/candidates')).data.candidates[0];
    assert.equal(albumCandidate.original.fields.address, address);
    assert.ok(albumCandidate.evidence.some(e => e.field === 'address' && e.excerpt === 'Ảnh 2: Địa chỉ: ' + address));

    const verificationPath = 'intake/jobs/' + gated.id + '/retry';
    const verify = { method: 'POST', data: { verifyTikTok: true } };
    assert.equal((await api(verificationPath, { ...verify, token: user })).status, 403);
    assert.equal((await api('intake/jobs/' + fromLink.id + '/retry', verify)).status, 409);
    assert.equal((await api(verificationPath, verify)).status, 201);
    assert.equal(interactivePhotoCalls, 0);
    await tick();
    const resumed = (await view(mixed.data.id)).jobs.find(item => item.id === gated.id);
    assert.equal(resumed.result_code, 'READY_FOR_REVIEW');
    assert.equal(resumed.reviews[0].status, 'PENDING');
    assert.equal(interactivePhotoCalls, 1);
    assert.equal(photoCalls, 2);
    const queueRow = await db.one('SELECT payload FROM studio_collection_queue WHERE id=$1', [gated.id]);
    assert.equal(queueRow.payload.verifyTikTok, undefined);
  } finally {
    await db.query("UPDATE studio_intake_runs SET state='stopped' WHERE actor_id=$1 AND state IN ('active','paused')", [actor.id]);
    await db.query("DELETE FROM studio_intake_provider_limits WHERE provider='gemini'");
    await db.query("UPDATE studio_discovery_settings SET settings=jsonb_set(settings,'{enabled}','false'),next_at=NULL WHERE actor_id=$1", [actor.id]);
    await app.close();
    global.fetch = nativeFetch;
    provider.closeAllConnections();
    await new Promise((resolve) => provider.close(resolve));
  }
});
