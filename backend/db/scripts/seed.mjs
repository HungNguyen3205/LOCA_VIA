/**
 * Nạp quán vào database: npm run db:seed            → quán thật đã xác minh (data/seed/places.json)
 *                         npm run db:seed -- --demo  → thêm quán DEMO (is_demo = true, chỉ hiện khi dev)
 * Chạy lại nhiều lần không tạo trùng (khớp theo tên + địa chỉ). Trường chưa xác minh để NULL.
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
try {
  for (const p of places) {
    const values = [
      p.name, p.name_en ?? null, p.address, p.district ?? null, p.lng, p.lat,
      p.description ?? null, p.description_en ?? null, p.dish_type ?? null, p.icon_key ?? p.dish_type ?? null,
      p.price_min_vnd ?? null, p.price_max_vnd ?? null, p.opening_hours ? JSON.stringify(p.opening_hours) : null,
      p.status ?? 'APPROVED', demo ? 'demo' : (p.source ?? 'seed'), p.place_type ?? null,
      p.signature_dish ?? null, p.signature_dish_en ?? null, demo, p.verified_at ?? null,
      p.sources ?? [], p.price_source ?? null, p.hours_source ?? null,
    ];
    const existing = await client.query('SELECT id FROM food_places WHERE name = $1 AND address = $2', [p.name, p.address]);
    if (existing.rows[0]) {
      await client.query(
        `UPDATE food_places SET name_en=$2, district=$4, location=ST_SetSRID(ST_MakePoint($5,$6),4326)::geography,
           description=$7, description_en=$8, dish_type=$9, icon_key=$10, price_min_vnd=$11, price_max_vnd=$12,
           opening_hours=$13, status=$14, source=$15, place_type=$16, signature_dish=$17, signature_dish_en=$18,
           is_demo=$19, verified_at=$20, verification_sources=$21, price_source=$22, hours_source=$23, updated_at=now()
         WHERE id = $24 AND address = $3 AND name = $1`,
        [...values, existing.rows[0].id],
      );
      updated++;
    } else {
      await client.query(
        `INSERT INTO food_places (name, name_en, address, district, location, description, description_en, dish_type, icon_key,
           price_min_vnd, price_max_vnd, opening_hours, status, source, place_type, signature_dish, signature_dish_en,
           is_demo, verified_at, verification_sources, price_source, hours_source)
         VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint($5,$6),4326)::geography,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
        values,
      );
      inserted++;
    }
  }
  console.log(`✓ ${demo ? 'Quán demo' : 'Quán thật'}: thêm ${inserted}, cập nhật ${updated} (${file.replace(root, '.')})`);
} finally {
  await client.end();
}
