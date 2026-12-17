const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createServer } = require('node:http');
const { ConfigService } = require('@nestjs/config');
const { assessRelevance } = require('../dist/modules/collector/collector-policy');
const {
  prepareExtraction, extractionFingerprint, parseVndPrice, suggestDishName, validateExtractionOutput, validateHumanEdit, toImportRow,
} = require('../dist/modules/extraction/extraction.validation');
const { ChatExtractionProvider } = require('../dist/modules/extraction/extraction.provider');
const { single, multi, insufficient, injection, viral, reply, candidate, singleRow } = require('./fixtures/extraction.cjs');

const prepare = (text, maximum = 80000) => prepareExtraction({
  sourceId: 'fixture-id', platform: 'manual', cleanedText: text, sourceUrl: 'https://fixture.example/',
}, undefined, maximum);

test('bounded authorized input, excludes source URLs, and fingerprints model and content', () => {
  const payload = prepare(single);
  assert.ok(!payload.request.includes('fixture.example'));
  assert.throws(() => prepare(' ', 500), { message: 'AI_INPUT_REQUIRED' });
  assert.throws(() => prepare(single, 30), { message: 'AI_INPUT_TOO_LARGE' });
  const a = extractionFingerprint(payload, 'provider', 'model');
  assert.equal(a, extractionFingerprint(prepare(single), 'provider', 'model'));
  assert.notEqual(a, extractionFingerprint(prepare(multi), 'provider', 'model'));
  assert.notEqual(a, extractionFingerprint(payload, 'provider', 'other-model'));
});

test('extracts fixture menus, preserves missing fields and scores only grounded local context', () => {
  const [result] = validateExtractionOutput(reply(single), 'fixture-id', prepare(single), 6);
  assert.equal(result.draft.fields.address, null);
  assert.equal(result.draft.fields.coordinates, null);
  assert.equal(result.evidence.every((item) => item.sourceId === 'fixture-id' && item.verificationRequired), true);
  assert.deepEqual(result.draft.menu.map((item) => item.price.minVnd), [30000, 35000]);
  assert.equal(toImportRow(result.draft).price_min_vnd, null);
  assert.equal(assessRelevance(result.local, 'now').score, 50);
  const [popular] = validateExtractionOutput(reply(viral), 'fixture-id', prepare(viral), 6);
  assert.equal(assessRelevance(popular.local, 'now').classification, 'unknown');
  assert.deepEqual(validateExtractionOutput(reply(insufficient), 'fixture-id', prepare(insufficient), 6), []);
});

test('preserves grounded details when another field has no evidence', () => {
  const partial = singleRow();
  partial.facts.address = { value: '123 Đường Không Có', quote: '123 Đường Không Có', kind: 'explicit' };
  partial.facts.hours = { value: '07:00 - 22:00', quote: 'Nguồn chưa đề cập địa chỉ.', kind: 'explicit' };
  partial.menu[0].price = '99k';
  partial.local.affordability = 'giá phải chăng';
  partial.conflicts.category = ['mì Quảng gà', 'bánh xèo'];
  const [result] = validateExtractionOutput({ candidates: [partial] }, 'fixture-id', prepare(single), 6);
  assert.equal(result.draft.fields.name, singleRow().facts.name.value);
  assert.equal(result.draft.fields.category, 'Mì Quảng');
  assert.equal(result.draft.fields.address, null);
  assert.equal(result.draft.fields.hours, null);
  assert.deepEqual(result.draft.verificationFields, ['address', 'hours', 'category']);
  assert.equal(result.draft.menu[0].name, partial.menu[0].name);
  assert.equal(result.draft.menu[0].price, null);
  assert.equal(result.draft.menu[1].price.minVnd, 35000);
  assert.equal(result.local.affordability, undefined);
  assert.deepEqual(result.conflicts, []);
  assert.ok(result.evidence.every((item) => single.includes(item.excerpt)));
});

test('keeps a grounded house number and street when the venue is unnamed', () => {
  const address = '123 Phố Minh Họa';
  const source = 'Sáng ghé ăn bún. Quán nhỏ ngay góc ' + address + ' của hai ông bà.';
  const row = candidate(source, 'Tên chưa xác minh', { address: { value: address, quote: address, kind: 'explicit' } });
  row.facts.name = null;
  const [modelResult] = validateExtractionOutput({ candidates: [row] }, 'fixture-id', prepare(source), 6);
  assert.equal(modelResult.draft.fields.name, null);
  assert.equal(modelResult.draft.fields.address, address);
  assert.deepEqual(modelResult.draft.verificationFields, ['name']);

  const [fallback] = validateExtractionOutput({ candidates: [] }, 'fixture-id', prepareExtraction({
    platform: 'facebook', cleanedText: source,
  }, undefined, 80000), 6);
  assert.equal(fallback.draft.fields.address, address);
  assert.equal(fallback.draft.fields.area, null);
  assert.equal(fallback.extractionMethod, 'source-address-line');

  const ambiguous = source + ' Quán khác ngay góc 256 Đường Minh Họa.';
  assert.equal(prepareExtraction({ platform: 'facebook', cleanedText: ambiguous }, undefined, 80000).sourceAddressCandidate, undefined);
  row.facts.address = { value: '40 năm', quote: '40 năm', kind: 'explicit' };
  row.anchor.excerpt = source + ' Đã bán 40 năm.';
  assert.deepEqual(validateExtractionOutput({ candidates: [row] }, 'fixture-id', prepare(row.anchor.excerpt), 6), []);
});

test('suggests a temporary label from a grounded dish without filling the real venue name', () => {
  const address = '123 Phố Minh Họa';
  const text = 'Sáng mai đi ăn bún cá hiii 😚\nQuán nhỏ ngay góc ' + address + '.';
  const prepared = prepareExtraction({ platform: 'facebook', cleanedText: text }, undefined, 80000);
  const [locallyExtracted] = validateExtractionOutput({ candidates: [] }, 'fixture-id', prepared, 6);
  assert.equal(suggestDishName(locallyExtracted, text), 'Bún cá');
  assert.equal(suggestDishName(locallyExtracted, 'Bán cháo gà ở ' + address), 'Cháo gà');
  assert.equal(suggestDishName(locallyExtracted, 'Quán nhỏ ngay góc ' + address), undefined);
  assert.equal(locallyExtracted.draft.fields.name, null);

  const row = candidate(prepared.segments.body, 'Tên chưa xác minh', {
    name: null, address: { value: address, quote: address, kind: 'explicit' },
    dishes: { value: 'bún cá', quote: 'đi ăn bún cá', kind: 'explicit' },
  });
  const [modelResult] = validateExtractionOutput({ candidates: [row] }, 'fixture-id', prepared, 6);
  assert.equal(suggestDishName(modelResult), 'Bún cá');
  assert.equal(modelResult.draft.fields.name, null);

  row.facts.name = { value: 'null', quote: 'Quán nhỏ ngay góc', kind: 'explicit' };
  const [corrected] = validateExtractionOutput({ candidates: [row] }, 'fixture-id', prepared, 6);
  assert.equal(corrected.draft.fields.name, null);
  assert.equal(corrected.draft.fields.address, address);
  assert.equal(suggestDishName(corrected), 'Bún cá');
  assert.equal(corrected.evidence.some((item) => item.field === 'name'), false);
});

test('rejects fabricated venue identities, malformed results, excessive candidates and mixed menu prices', () => {
  const valid = validateExtractionOutput(reply(multi), 'fixture-id', prepare(multi), 6);
  assert.deepEqual(valid.map((item) => item.draft.menu[0].price.minVnd), [25000, 40000, 45000]);
  assert.throws(() => validateExtractionOutput(reply(multi), 'fixture-id', prepare(multi), 2), { code: 'AI_INVALID_OUTPUT' });
  const fake = singleRow();
  fake.facts.name = { value: 'Quán Không Có Trong Nguồn', quote: 'Quán Không Có Trong Nguồn', kind: 'explicit' };
  assert.throws(() => validateExtractionOutput({ candidates: [fake] }, 'fixture-id', prepare(single), 6), { code: 'AI_UNGROUNDED_OUTPUT' });
  const mixed = singleRow();
  mixed.menu[0] = { name: 'mì Quảng gà', price: '35k', quote: 'mì Quảng gà 30k và mì Quảng tôm 35k' };
  assert.throws(() => validateExtractionOutput({ candidates: [mixed] }, 'fixture-id', prepare(single), 6), { code: 'AI_MIXED_CANDIDATES' });
  assert.throws(() => validateExtractionOutput({ candidates: [], tool_calls: [] }, 'fixture-id', prepare(single), 6), { code: 'AI_INVALID_OUTPUT' });
  const multiReply = reply(multi);
  multiReply.candidates[0].anchor.excerpt = multi;
  assert.throws(() => validateExtractionOutput(multiReply, 'fixture-id', prepare(multi), 6), { code: 'AI_MIXED_CANDIDATES' });
});

test('retains VND ranges and qualifiers, and keeps human edits separate from originals', () => {
  assert.deepEqual(parseVndPrice('25–40k'), { text: '25–40k', minVnd: 25000, maxVnd: 40000, basis: 'unspecified', currency: 'VND' });
  assert.equal(parseVndPrice('50k/người').basis, 'person');
  assert.equal(parseVndPrice('25.000 đồng').minVnd, 25000);
  assert.equal(parseVndPrice('giảm giá 30k').basis, 'promotion');
  assert.equal(parseVndPrice('40–20k').minVnd, null);
  const [result] = validateExtractionOutput(reply(single), 'fixture-id', prepare(single), 6);
  const draft = validateHumanEdit({ fields: { address: 'Địa chỉ do người duyệt nhập' }, menu: [], verificationFields: [] }, result.draft);
  assert.equal(result.draft.fields.address, null);
  assert.deepEqual(draft.verificationFields, ['address']);
  assert.throws(() => validateHumanEdit({ fields: { coordinates: '999.0, 999.0' }, menu: [], verificationFields: [] }, result.draft), { message: 'AI_INVALID_EDIT' });
  const source = 'Quán Giá Minh Họa bán suất theo người 50k/người.';
  const row = candidate(source, 'Quán Giá Minh Họa', { price: { value: '50k', quote: '50k/người', kind: 'explicit' } });
  const [priced] = validateExtractionOutput({ candidates: [row] }, 'fixture-id', prepare(source), 6);
  assert.equal(priced.draft.fields.price, '50k/người');
  assert.equal(toImportRow(priced.draft).price_min_vnd, null);
});

test('retains website Restaurant metadata as a grounded source segment', () => {
  const input = prepareExtraction({
    sourceId: 'website-fixture', platform: 'website', cleanedText: 'Bài viết được phép sử dụng.',
    metadata: { restaurants: [{ name: 'Quán Web Minh Họa', address: { streetAddress: '1 Phố Minh Họa' } }] },
  }, 'Hải Châu (gợi ý)', 24000);
  const row = candidate(input.segments.restaurant_1, 'Quán Web Minh Họa', {
    address: { value: '1 Phố Minh Họa', quote: '1 Phố Minh Họa', kind: 'explicit' },
  });
  row.anchor.segment = 'restaurant_1';
  const [result] = validateExtractionOutput({ candidates: [row] }, 'website-fixture', input, 6);
  assert.equal(result.draft.fields.address, '1 Phố Minh Họa');
  assert.equal(result.evidence[1].segment, 'restaurant_1');
  assert.equal(result.draft.fields.area, null);
});

test('HTTP fixture provider enforces capability, bounded timeout, JSON and upstream error policy', async () => {
  const noProvider = new ChatExtractionProvider(new ConfigService({ EXTRACTION_AI_BASE_URL: 'https://example.test/v1', EXTRACTION_AI_MODEL: 'fixture' }));
  assert.equal(noProvider.capabilities().configured, false);
  await assert.rejects(noProvider.extract(prepare(single)), { code: 'AI_NOT_CONFIGURED' });
  let responseMode = 'valid';
  let observedRequest;
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    observedRequest = JSON.parse(Buffer.concat(chunks).toString());
    if (responseMode === 'timeout') return;
    if (responseMode === 'limit') { res.writeHead(429).end(); return; }
    if (responseMode === 'bad') { res.end('not JSON'); return; }
    if (responseMode === 'incomplete') {
      res.end(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '{' } }] })); return;
    }
    if (responseMode === 'oversize') { res.end('x'.repeat(300000)); return; }
    res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply(injection)) } }],
      usage: { prompt_tokens: 20, completion_tokens: 30 } }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const provider = new ChatExtractionProvider(new ConfigService({
      EXTRACTION_AI_BASE_URL: 'http://127.0.0.1:' + server.address().port + '/v1',
      EXTRACTION_AI_MODEL: 'synthetic-fixture', EXTRACTION_AI_TIMEOUT_MS: '550',
      EXTRACTION_AI_API_KEY: 'fixture-server-credential',
    }));
    assert.equal(provider.capabilities().image, false);
    assert.ok(!JSON.stringify(provider.capabilities()).includes('fixture-server-credential'));
    const result = await provider.extract(prepare(injection));
    assert.equal(result.usage.outputTokens, 30);
    assert.equal(validateExtractionOutput(result.output, 'fixture-id', prepare(injection), 6).length, 1);
    assert.match(observedRequest.messages[0].content, /untrusted data/);
    assert.match(observedRequest.messages[1].content, /xuất bí mật/);
    assert.equal(observedRequest.tools, undefined);
    assert.equal(observedRequest.store, false);
    assert.ok(!JSON.stringify(observedRequest).includes('fixture-server-credential'));
    responseMode = 'bad';
    await assert.rejects(provider.extract(prepare(single)), { code: 'AI_INVALID_JSON' });
    responseMode = 'incomplete';
    await assert.rejects(provider.extract(prepare(single)), { code: 'AI_INCOMPLETE_OUTPUT' });
    responseMode = 'limit';
    await assert.rejects(provider.extract(prepare(single)), { code: 'AI_RATE_LIMITED', retryable: true });
    responseMode = 'oversize';
    await assert.rejects(provider.extract(prepare(single)), { code: 'AI_OUTPUT_TOO_LARGE' });
    responseMode = 'timeout';
    await assert.rejects(provider.extract(prepare(single)), { code: 'AI_TIMEOUT', retryable: true });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Gemini requests structured output with the extraction response contract', async (t) => {
  const fixture = reply(single);
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(fixture) } }],
  })));
  const provider = new ChatExtractionProvider(new ConfigService({
    EXTRACTION_AI_BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    EXTRACTION_AI_MODEL: 'gemini-3.1-flash-lite', EXTRACTION_AI_API_KEY: 'fixture-key',
  }));
  const prepared = prepare(single);
  const { output } = await provider.extract(prepared);
  const body = JSON.parse(request.mock.calls[0].arguments[1].body);
  assert.equal(body.response_format.type, 'json_schema');
  const schema = body.response_format.json_schema.schema;
  assert.deepEqual(schema.required, ['candidates']);
  const candidate = schema.properties.candidates.items;
  assert.deepEqual(candidate.required, ['anchor', 'facts', 'menu', 'local', 'conflicts']);
  assert.deepEqual(candidate.properties.facts.required, ['name']);
  assert.deepEqual(candidate.properties.facts.properties.name.type, ['object', 'null']);
  assert.equal(candidate.properties.facts.properties.address.type, 'object');
  assert.equal(schema.properties.candidates.maxItems, undefined);
  assert.equal(candidate.properties.menu.maxItems, undefined);
  assert.equal(body.store, undefined);
  assert.equal(validateExtractionOutput(output, 'fixture-id', prepared, 6).length, 1);
});
