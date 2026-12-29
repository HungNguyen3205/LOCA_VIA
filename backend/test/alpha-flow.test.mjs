/**
 * Kiểm thử luồng Alpha với backend + PostgreSQL/PostGIS THẬT (không mock):
 *   1. npm run dev  (hoặc chỉ backend)      2. npm run test:api
 * Test tự tạo dữ liệu riêng (email *@locavia.test, 1 quán "Test ·" chờ duyệt) và xoá đi khi xong –
 * không đụng dữ liệu khác. API_URL mặc định http://localhost:4000/api.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { dbConfig } from '../db/scripts/db-config.mjs';

const API = process.env.API_URL ?? 'http://localhost:4000/api';

// Test ghi rồi xoá dữ liệu thật → chỉ chạy trên DB local, không bao giờ chạy vào DB chung của nhóm.
const dbHost = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).hostname : (process.env.POSTGRES_HOST ?? 'localhost');
if (!['localhost', '127.0.0.1', '::1'].includes(dbHost) && process.env.ALLOW_REMOTE_TEST_DB !== '1') {
  console.error(`Từ chối chạy test: DATABASE_URL trỏ tới "${dbHost}" (không phải DB local).\n` +
    'Thêm # trước DATABASE_URL trong .env (dùng DB local) rồi chạy lại backend + test.');
  process.exit(1);
}
const run = Date.now().toString(36);
const db = new pg.Client(dbConfig());

// Quán công khai dùng để check-in (tạo riêng cho test, toạ độ gần cầu Rồng)
const PLACE = { lat: 16.0612, lng: 108.2265 };
let approvedId;
let pendingId;
let unverifiedId;
const userIds = [];

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, body: json };
}

async function register(name) {
  const r = await call('POST', '/auth/register', { body: { email: `${name}-${run}@locavia.test`, password: 'matkhau-test-123', displayName: `Test ${name}` } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  userIds.push(r.body.user.id);
  return r.body;
}

before(async () => {
  await db.connect();
  // Quán công khai phải có nguồn kiểm chứng + ngày xác minh (view studio_public_food_places)
  const ins = `INSERT INTO food_places (name, address, district, location, dish_type, icon_key, status, source, verified_at, verification_sources)
               VALUES ($1, $2, 'Hải Châu', ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, 'mi-quang', 'mi-quang', $5, 'test', $6, $7) RETURNING id`;
  const verified = [new Date(Date.now() - 86_400_000).toISOString().slice(0, 10), ['https://example.com/nguon-kiem-chung']];
  approvedId = (await db.query(ins, [`Test · Mì Quảng Duyệt ${run}`, `Test ${run}`, PLACE.lng, PLACE.lat, 'APPROVED', ...verified])).rows[0].id;
  pendingId = (await db.query(ins, [`Test · Chờ Duyệt ${run}`, `Test ${run}`, PLACE.lng, PLACE.lat, 'PENDING', ...verified])).rows[0].id;
  // APPROVED nhưng KHÔNG có nguồn / ngày xác minh → không được công khai, AI không được dùng
  unverifiedId = (await db.query(ins, [`Test · Chưa Xác Minh ${run}`, `Test ${run}`, PLACE.lng, PLACE.lat, 'APPROVED', null, []])).rows[0].id;
});

after(async () => {
  const places = [approvedId, pendingId, unverifiedId].filter(Boolean);
  await db.query('DELETE FROM moderation_logs WHERE target_id = ANY($1::uuid[]) OR admin_id = ANY($2::uuid[])', [places, userIds]);
  await db.query('DELETE FROM feedback WHERE place_id = ANY($1::uuid[])', [places]);
  await db.query('DELETE FROM check_ins WHERE place_id = ANY($1::uuid[])', [places]);
  await db.query('DELETE FROM food_places WHERE id = ANY($1::uuid[])', [places]);
  await db.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
  await db.end();
});

describe('Quán: chỉ quán đã duyệt được công khai', () => {
  test('danh sách có quán APPROVED, không có quán PENDING', async () => {
    const r = await call('GET', '/places');
    assert.equal(r.status, 200);
    const ids = r.body.map((p) => p.id);
    assert.ok(ids.includes(approvedId));
    assert.ok(!ids.includes(pendingId));
  });

  test('quán APPROVED nhưng chưa có nguồn / ngày xác minh → không công khai', async () => {
    const r = await call('GET', '/places');
    assert.ok(!r.body.some((p) => p.id === unverifiedId));
    assert.equal((await call('GET', `/places/${unverifiedId}`)).status, 404);
  });

  test('chi tiết quán PENDING → 404; id sai định dạng → 404', async () => {
    assert.equal((await call('GET', `/places/${pendingId}`)).status, 404);
    assert.equal((await call('GET', '/places/khong-phai-uuid')).status, 404);
  });

  test('tìm không dấu "mi quang duyet" ra quán "Mì Quảng Duyệt"', async () => {
    const r = await call('GET', `/places?q=${encodeURIComponent('mi quang duyet ' + run)}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.map((p) => p.id), [approvedId]);
  });

  test('lọc giá: quán chưa có giá không khớp', async () => {
    const r = await call('GET', '/places?price=under30');
    assert.ok(!r.body.some((p) => p.id === approvedId));
  });

  test('thiếu thông tin thì trả null, không tự tạo', async () => {
    const r = await call('GET', `/places/${approvedId}`);
    assert.equal(r.body.priceMinVnd, null);
    assert.equal(r.body.openingHours, null);
    assert.equal(r.body.ratingAvg, null);
    assert.equal(r.body.ratingCount, 0);
  });
});

describe('Check-in → feedback → duyệt', () => {
  let a;
  let b;
  let admin;
  let checkInId;
  let feedbackId;

  before(async () => {
    a = await register('a');
    b = await register('b');
    // Admin: tạo thẳng trong DB (giống npm run db:admin)
    const email = `admin-${run}@locavia.test`;
    const hash = await bcrypt.hash('matkhau-admin-123', 10);
    const id = (await db.query(`INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'ADMIN') RETURNING id`, [email, hash])).rows[0].id;
    userIds.push(id);
    const login = await call('POST', '/auth/login', { body: { email, password: 'matkhau-admin-123' } });
    assert.equal(login.status, 200);
    admin = login.body;
  });

  test('chưa đăng nhập không check-in được (401)', async () => {
    const r = await call('POST', '/checkins', { body: { placeId: approvedId, ...PLACE, accuracy: 10 } });
    assert.equal(r.status, 401);
  });

  test('ngoài bán kính 50 m → 422 TOO_FAR (≈ 111 m)', async () => {
    const r = await call('POST', '/checkins', { token: a.token, body: { placeId: approvedId, lat: PLACE.lat + 0.001, lng: PLACE.lng, accuracy: 10 } });
    assert.equal(r.status, 422);
    assert.equal(r.body.reason, 'TOO_FAR');
    assert.ok(r.body.distanceMeters > 100 && r.body.distanceMeters < 125, `distance ${r.body.distanceMeters}`);
  });

  test('độ chính xác GPS kém (±120 m) → 422 LOW_ACCURACY', async () => {
    const r = await call('POST', '/checkins', { token: a.token, body: { placeId: approvedId, ...PLACE, accuracy: 120 } });
    assert.equal(r.status, 422);
    assert.equal(r.body.reason, 'LOW_ACCURACY');
  });

  test('quán chưa duyệt → 422 PLACE_NOT_FOUND', async () => {
    const r = await call('POST', '/checkins', { token: a.token, body: { placeId: pendingId, ...PLACE, accuracy: 10 } });
    assert.equal(r.status, 422);
    assert.equal(r.body.reason, 'PLACE_NOT_FOUND');
  });

  test('trong bán kính (≈ 33 m) → 201, server xác nhận', async () => {
    const r = await call('POST', '/checkins', { token: a.token, body: { placeId: approvedId, lat: PLACE.lat + 0.0003, lng: PLACE.lng, accuracy: 12 } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.ok, true);
    assert.ok(r.body.distanceMeters > 25 && r.body.distanceMeters < 40);
    checkInId = r.body.checkInId;
  });

  test('RULE-03: bảng check_ins không có cột toạ độ', async () => {
    const cols = (await db.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'check_ins'`)).rows.map((r) => r.column_name);
    assert.ok(!cols.some((c) => /lat|lng|lon|location|geom/i.test(c)), cols.join(','));
  });

  test('chưa có check-in hợp lệ → không gửi feedback được (403)', async () => {
    // B dùng check-in của A
    const r = await call('POST', '/feedback', { token: b.token, body: { checkInId, rating: 5, text: 'không phải của tôi' } });
    assert.equal(r.status, 403);
    // id bịa
    const r2 = await call('POST', '/feedback', { token: b.token, body: { checkInId: '00000000-0000-0000-0000-000000000000', rating: 5 } });
    assert.equal(r2.status, 403);
  });

  test('A gửi feedback → PENDING; gửi lần 2 cho cùng check-in → 409', async () => {
    const r = await call('POST', '/feedback', { token: a.token, body: { checkInId, rating: 4, text: 'Mì ngon, nước dùng đậm.' } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.status, 'PENDING');
    feedbackId = r.body.id;
    const again = await call('POST', '/feedback', { token: a.token, body: { checkInId, rating: 1 } });
    assert.equal(again.status, 409);
  });

  test('feedback chưa duyệt không công khai', async () => {
    const r = await call('GET', `/feedback?placeId=${approvedId}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.length, 0);
  });

  test('B không sửa được feedback của A (404); A sửa được khi còn chờ duyệt', async () => {
    assert.equal((await call('PATCH', `/feedback/${feedbackId}`, { token: b.token, body: { rating: 1 } })).status, 404);
    const r = await call('PATCH', `/feedback/${feedbackId}`, { token: a.token, body: { rating: 5 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.rating, 5);
  });

  test('người dùng thường không vào được API kiểm duyệt (403)', async () => {
    assert.equal((await call('GET', '/moderation/feedback', { token: a.token })).status, 403);
    assert.equal((await call('POST', `/moderation/feedback/${feedbackId}`, { token: a.token, body: { action: 'approve' } })).status, 403);
  });

  test('admin duyệt → công khai (không lộ email) + điểm trung bình cập nhật; sau duyệt A không sửa được', async () => {
    const list = await call('GET', '/moderation/feedback?status=PENDING', { token: admin.token });
    assert.ok(list.body.some((f) => f.id === feedbackId));
    const r = await call('POST', `/moderation/feedback/${feedbackId}`, { token: admin.token, body: { action: 'approve' } });
    assert.equal(r.status, 201);
    const pub = await call('GET', `/feedback?placeId=${approvedId}`);
    assert.equal(pub.body.length, 1);
    assert.equal(pub.body[0].authorName, 'Test a');
    assert.ok(!JSON.stringify(pub.body).includes('@locavia.test'));
    const place = await call('GET', `/places/${approvedId}`);
    assert.equal(place.body.ratingAvg, 5);
    assert.equal(place.body.ratingCount, 1);
    assert.equal((await call('PATCH', `/feedback/${feedbackId}`, { token: a.token, body: { rating: 1 } })).status, 409);
  });

  test('lịch sử chỉ có check-in của chính mình', async () => {
    const mine = await call('GET', '/checkins/me', { token: a.token });
    assert.ok(mine.body.some((c) => c.id === checkInId && c.feedback?.status === 'APPROVED'));
    const other = await call('GET', '/checkins/me', { token: b.token });
    assert.equal(other.body.length, 0);
  });
});

describe('Trợ lý AI: qua backend, cần đăng nhập, chỉ dùng quán đã duyệt', () => {
  let user;
  let admin;
  const ask = (token, body) => call('POST', '/assistant/chat', { token, body });
  const QUOTA = Number(process.env.AI_DAILY_QUOTA_PER_USER ?? 20) || 20;

  before(async () => {
    user = await register('ai');
    const email = `admin-ai-${run}@locavia.test`;
    const hash = await bcrypt.hash('matkhau-admin-123', 10);
    userIds.push((await db.query(`INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'ADMIN') RETURNING id`, [email, hash])).rows[0].id);
    admin = (await call('POST', '/auth/login', { body: { email, password: 'matkhau-admin-123' } })).body;
  });

  test('chưa đăng nhập → 401', async () => {
    assert.equal((await ask(undefined, { messages: [{ role: 'user', content: 'quán bánh xèo' }] })).status, 401);
  });

  test('dữ liệu sai → 400 (không có câu hỏi, câu cuối không phải của người dùng, toạ độ sai)', async () => {
    assert.equal((await ask(user.token, { messages: [] })).status, 400);
    assert.equal((await ask(user.token, { messages: [{ role: 'assistant', content: 'chào' }] })).status, 400);
    assert.equal((await ask(user.token, { messages: [{ role: 'user', content: 'gần đây' }], user_location: { lat: 200, lng: 0 } })).status, 400);
  });

  test('danh mục gửi cho AI: có quán đã duyệt, KHÔNG có quán chờ duyệt / chưa xác minh / demo; chỉ ADMIN xem được', async () => {
    assert.equal((await call('GET', '/assistant/catalog', { token: user.token })).status, 403);
    const r = await call('GET', '/assistant/catalog', { token: admin.token });
    assert.equal(r.status, 200);
    const ids = r.body.locations.map((l) => l.restaurant_id);
    assert.ok(ids.includes(approvedId));
    assert.ok(!ids.includes(pendingId));
    assert.ok(!ids.includes(unverifiedId));
    const demo = await db.query('SELECT id FROM food_places WHERE is_demo');
    assert.ok(!demo.rows.some((d) => ids.includes(d.id)));
  });

  test('AI trả lời (200) hoặc báo chưa sẵn sàng (503) – lỗi phía AI không trừ lượt', async () => {
    const r = await ask(user.token, { messages: [{ role: 'user', content: 'Gợi ý quán bánh xèo cho 2 người' }] });
    assert.ok([200, 503].includes(r.status), JSON.stringify(r.body));
    const used = (await db.query('SELECT coalesce(sum(count), 0)::int AS n FROM assistant_usage WHERE user_id = $1', [user.user.id])).rows[0].n;
    assert.equal(used, r.status === 200 ? 1 : 0);
  });

  test(`hết ${QUOTA} lượt/ngày → 429 AI_QUOTA_EXCEEDED`, async () => {
    await db.query(
      `INSERT INTO assistant_usage (user_id, day, count) VALUES ($1, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, $2)
       ON CONFLICT (user_id, day) DO UPDATE SET count = $2`,
      [user.user.id, QUOTA],
    );
    const r = await ask(user.token, { messages: [{ role: 'user', content: 'quán ăn sáng' }] });
    assert.equal(r.status, 429);
    assert.equal(r.body.message, 'AI_QUOTA_EXCEEDED');
  });
});

describe('Cột mốc bản đồ (bảng landmarks)', () => {
  const id = `test-${run}`;
  const BBOX = '108.20,16.05,108.25,16.08';

  before(async () => {
    await db.query(
      `INSERT INTO landmarks (id, name_vi, name_en, location, emoji, model_url, model_location, model_rotation_deg, model_min_zoom)
       VALUES ($1, 'Test cột mốc', 'Test landmark', ST_SetSRID(ST_MakePoint(108.2265, 16.0612), 4326)::geography, '🧪',
               '/landmarks/test.glb', ST_SetSRID(ST_MakePoint(108.2266, 16.0613), 4326)::geography, 12.5, 13)`,
      [id],
    );
    await db.query(
      `INSERT INTO landmarks (id, name_vi, name_en, location, is_active)
       VALUES ($1, 'Test tắt', 'Test off', ST_SetSRID(ST_MakePoint(108.2267, 16.0614), 4326)::geography, false)`,
      [`${id}-off`],
    );
  });
  after(async () => {
    await db.query('DELETE FROM landmarks WHERE id = ANY($1)', [[id, `${id}-off`]]);
  });

  test('trong khung nhìn → có cột mốc đang bật (kèm mô hình 3D), không có cột mốc đã tắt; không cần đăng nhập', async () => {
    const r = await call('GET', `/landmarks?bbox=${BBOX}`);
    assert.equal(r.status, 200);
    const lm = r.body.find((l) => l.id === id);
    assert.ok(lm);
    assert.equal(lm.vi, 'Test cột mốc');
    assert.equal(lm.image, null);
    assert.deepEqual(
      { url: lm.model3d.url, rotationDeg: lm.model3d.rotationDeg, minZoom: lm.model3d.minZoom },
      { url: '/landmarks/test.glb', rotationDeg: 12.5, minZoom: 13 },
    );
    assert.ok(Math.abs(lm.model3d.lng - 108.2266) < 1e-6);
    assert.ok(!r.body.some((l) => l.id === `${id}-off`));
    assert.ok(!('notes' in lm));
  });

  test('ngoài khung nhìn → không có', async () => {
    const r = await call('GET', '/landmarks?bbox=105.80,21.00,105.90,21.05');
    assert.equal(r.status, 200);
    assert.ok(!r.body.some((l) => l.id === id));
  });

  test('bbox sai / quá lớn / thiếu → 400', async () => {
    for (const q of ['?bbox=1,2,3', '?bbox=108.3,16,108.2,16.1', '?bbox=100,5,115,25', '?bbox=a,b,c,d', '']) {
      assert.equal((await call('GET', `/landmarks${q}`)).status, 400, q);
    }
  });
});

describe('Giới hạn tần suất', () => {
  test('đăng nhập sai liên tục → 429 sau 10 lần / phút', async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) {
      last = (await call('POST', '/auth/login', { body: { email: `nobody-${run}@locavia.test`, password: 'sai-mat-khau' } })).status;
      if (last === 429) break;
    }
    assert.equal(last, 429);
  });
});
