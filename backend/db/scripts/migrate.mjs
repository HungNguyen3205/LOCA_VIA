/**
 * Chạy migration: npm run db:migrate
 * - Mỗi file backend/db/migrations/NNN_ten.sql chạy đúng 1 lần, trong 1 transaction, theo thứ tự tên.
 * - Đã chạy → ghi vào bảng schema_migrations. KHÔNG sửa file đã chạy; muốn đổi schema thì thêm file mới.
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { dbConfig } from './db-config.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
const client = new pg.Client(dbConfig());

try {
  await client.connect();
} catch (e) {
  console.error(`✗ Không kết nối được PostgreSQL (${e.code ?? e.message}). Xem mục "Database" trong README.md.`);
  process.exit(1);
}

try {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const done = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  let ran = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(join(dir, f), 'utf8');
    process.stdout.write(`→ ${f} … `);
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
      await client.query('COMMIT');
      console.log('ok');
      ran++;
    } catch (e) {
      await client.query('ROLLBACK');
      console.log('LỖI');
      throw e;
    }
  }
  console.log(ran ? `✓ Đã chạy ${ran} migration.` : '✓ Database đã ở phiên bản mới nhất.');
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
