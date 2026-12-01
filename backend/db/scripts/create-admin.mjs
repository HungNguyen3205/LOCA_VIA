/**
 * Tạo (hoặc nâng quyền) tài khoản admin: npm run db:admin -- <email> <mật-khẩu>
 * Không có tài khoản admin mặc định trong code – mỗi máy tự tạo.
 */
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { dbConfig } from './db-config.mjs';

const [email, password] = process.argv.slice(2);
if (!email || !password || password.length < 8) {
  console.error('Cách dùng: npm run db:admin -- <email> <mật-khẩu ≥ 8 ký tự>');
  process.exit(1);
}
const client = new pg.Client(dbConfig());
await client.connect();
try {
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, role) VALUES (lower($1), $2, 'ADMIN')
     ON CONFLICT (email) DO UPDATE SET role = 'ADMIN', password_hash = EXCLUDED.password_hash, updated_at = now()
     RETURNING id`,
    [email, hash],
  );
  await client.query(`INSERT INTO profiles (user_id, display_name) VALUES ($1, 'Admin') ON CONFLICT (user_id) DO NOTHING`, [rows[0].id]);
  console.log(`✓ Admin: ${email.toLowerCase()}`);
} finally {
  await client.end();
}
