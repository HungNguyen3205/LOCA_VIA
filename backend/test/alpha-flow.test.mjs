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
const run = Date.now().toString(36);
const db = new pg.Client(dbConfig());

// Quán công khai dùng để check-in (tạo riêng cho test, toạ độ gần cầu Rồng)
const PLACE = { lat: 16.0612, lng: 108.2265 };
let approvedId;
let pendingId;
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
  const ins = `INSERT INTO food_places (name, address, district, location, dish_type, icon_key, status, source)
               VALUES ($1, $2, 'Hải Châu', ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, 'mi-quang', 'mi-quang', $5, 'test') RETURNING id`;
  approvedId = (await db.query(ins, [`Test · Mì Quảng Duyệt ${run}`, `Test ${run}`, PLACE.lng, PLACE.lat, 'APPROVED'])).rows[0].id;
  pendingId = (await db.query(ins, [`Test · Chờ Duyệt ${run}`, `Test ${run}`, PLACE.lng, PLACE.lat, 'PENDING'])).rows[0].id;
});

after(async () => {
  const places = [approvedId, pendingId].filter(Boolean);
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
