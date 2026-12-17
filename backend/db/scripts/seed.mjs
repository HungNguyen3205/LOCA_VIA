/**
 * Nạp quán vào database: npm run db:seed            → quán thật đã xác minh (data/seed/places.json)
 *                         npm run db:seed -- --demo  → thêm quán DEMO (is_demo = true, không xuất hiện trong Places công khai)
 * Chạy lại nhiều lần không tạo trùng (khớp theo tên + địa chỉ). Trường chưa xác minh để NULL.
 *
 * Trạng thái (status): file seed quyết định, TRỪ KHI admin đã duyệt/ẩn quán đó trên giao diện (có moderation_logs)
 * → giữ quyết định của admin, không đè lại khi chạy seed.
 * Thực đơn: `price_vnd` chỉ điền khi giá có nguồn; `unverified_price_vnd` (giá tham khảo chưa xác minh) KHÔNG nạp vào DB.
 * Cột mốc bản đồ (data/seed/landmarks.json → bảng landmarks): nạp cùng lúc với quán thật, khớp theo `id`.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { dbConfig } from './db-config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const demo = process.argv.includes('--demo');
const file = join(root, 'data', 'seed', demo ? 'demo-places.json' : 'places.json');
const places = JSON.parse(await readFile(file, 'utf8'));

const client = new pg.Client(dbConfig());
await client.connect();
let inserted = 0;
let updated = 0;
let menuInserted = 0;
let menuUpdated = 0;
try {
  for (const p of places) {
    const values = [
      p.name, p.name_en ?? null, p.address, p.district ?? null, p.lng, p.lat,
      p.description ?? null, p.description_en ?? null, p.dish_type ?? null, p.icon_key ?? p.dish_type ?? null,
      p.price_min_vnd ?? null, p.price_max_vnd ?? null, p.opening_hours ? JSON.stringify(p.opening_hours) : null,
      p.status ?? 'APPROVED', demo ? 'demo' : (p.source ?? 'seed'), p.place_type ?? null,
      p.signature_dish ?? null, p.signature_dish_en ?? null, demo, p.verified_at ?? null,
      p.sources ?? [], p.price_source ?? null, p.hours_source ?? null, p.meal_category ?? null,
    ];
    let placeId;
    const existing = await client.query('SELECT id FROM food_places WHERE name = $1 AND address = $2', [p.name, p.address]);
    if (existing.rows[0]) {
      placeId = existing.rows[0].id;
      await client.query(
        `UPDATE food_places SET name_en=$2, district=$4, location=ST_SetSRID(ST_MakePoint($5,$6),4326)::geography,
           description=$7, description_en=$8, dish_type=$9, icon_key=$10, price_min_vnd=$11, price_max_vnd=$12,
           opening_hours=$13,
           status = CASE WHEN EXISTS (SELECT 1 FROM moderation_logs l WHERE l.target_type = 'place' AND l.target_id = $25)
                         THEN food_places.status ELSE $14 END,
           source=$15, place_type=$16, signature_dish=$17, signature_dish_en=$18,
           is_demo=$19, verified_at=$20, verification_sources=$21, price_source=$22, hours_source=$23, meal_category=$24, updated_at=now()
         WHERE id = $25 AND address = $3 AND name = $1`,
        [...values, placeId],
      );
      updated++;
    } else {
      const res = await client.query(
        `INSERT INTO food_places (name, name_en, address, district, location, description, description_en, dish_type, icon_key,
           price_min_vnd, price_max_vnd, opening_hours, status, source, place_type, signature_dish, signature_dish_en,
           is_demo, verified_at, verification_sources, price_source, hours_source, meal_category)
         VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint($5,$6),4326)::geography,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
         RETURNING id`,
        values,
      );
      placeId = res.rows[0].id;
      inserted++;
    }

    if (Array.isArray(p.menu) && p.menu.length > 0 && placeId) {
      for (const m of p.menu) {
        const dishName = typeof m?.name === 'string' ? m.name.trim() : '';
        if (!dishName) continue;
        const priceVnd = typeof m.price_vnd === 'number' ? m.price_vnd : null;
        const isSig = Boolean(m.is_signature);
        const kind = ['kho', 'nuoc', 'trang_mieng'].includes(m.kind) ? m.kind : null;
        const existingItem = await client.query(
          `SELECT id FROM menu_items WHERE place_id = $1 AND name = $2 AND studio_retired_at IS NULL LIMIT 1`,
          [placeId, dishName],
        );
        if (existingItem.rows[0]) {
          await client.query(
            `UPDATE menu_items SET price_vnd = $2, is_signature = $3, dish_kind = $4 WHERE id = $1`,
            [existingItem.rows[0].id, priceVnd, isSig, kind],
          );
          menuUpdated++;
        } else {
          await client.query(
            `INSERT INTO menu_items (place_id, name, price_vnd, is_signature, dish_kind) VALUES ($1, $2, $3, $4, $5)`,
            [placeId, dishName, priceVnd, isSig, kind],
          );
          menuInserted++;
        }
      }
    }
  }
  if (!demo) {
    const landmarks = JSON.parse(await readFile(join(root, 'data', 'seed', 'landmarks.json'), 'utf8'));
    for (const l of landmarks) {
      const m = l.model ?? null;
      await client.query(
        `INSERT INTO landmarks (id, name_vi, name_en, city, location, image_url, emoji, icon_size,
           model_url, model_location, model_rotation_deg, model_altitude, model_min_zoom, model_bytes, model_triangles, notes, is_active)
         VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, $7, $8, $9,
           $10, CASE WHEN $10::text IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($11, $12), 4326)::geography END,
           $13, $14, $15, $16, $17, $18, $19)
         ON CONFLICT (id) DO UPDATE SET name_vi = EXCLUDED.name_vi, name_en = EXCLUDED.name_en, city = EXCLUDED.city,
           location = EXCLUDED.location, image_url = EXCLUDED.image_url, emoji = EXCLUDED.emoji, icon_size = EXCLUDED.icon_size,
           model_url = EXCLUDED.model_url, model_location = EXCLUDED.model_location, model_rotation_deg = EXCLUDED.model_rotation_deg,
           model_altitude = EXCLUDED.model_altitude, model_min_zoom = EXCLUDED.model_min_zoom, model_bytes = EXCLUDED.model_bytes,
           model_triangles = EXCLUDED.model_triangles, notes = EXCLUDED.notes, is_active = EXCLUDED.is_active, updated_at = now()`,
        [
          l.id, l.name_vi, l.name_en, l.city ?? 'da-nang', l.lng, l.lat, l.image_url ?? null, l.emoji ?? '📍', l.icon_size ?? 96,
          m?.url ?? null, m?.lng ?? null, m?.lat ?? null, m?.rotation_deg ?? 0, m?.altitude ?? 0, m?.min_zoom ?? 12,
          m?.bytes ?? null, m?.triangles ?? null, l.notes ?? null, l.active ?? true,
        ],
      );
    }
    console.log(`✓ Cột mốc bản đồ: ${landmarks.length} (data/seed/landmarks.json)`);
  }
  console.log(
    `✓ ${demo ? 'Quán demo' : 'Quán thật'}: thêm ${inserted}, cập nhật ${updated} · Món ăn: thêm ${menuInserted}, cập nhật ${menuUpdated} (${file.replace(root, '.')})`,
  );
} finally {
  await client.end();
}
