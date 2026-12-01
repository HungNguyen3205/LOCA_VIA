/** Cấu hình kết nối dùng chung cho các script database (giống backend/src/database/db-config.ts) */
export function dbConfig() {
  if (process.env.DATABASE_URL) return { connectionString: process.env.DATABASE_URL };
  return {
    host: process.env.POSTGRES_HOST ?? 'localhost',
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    user: process.env.POSTGRES_USER ?? 'locavia',
    password: process.env.POSTGRES_PASSWORD ?? 'locavia',
    database: process.env.POSTGRES_DB ?? 'locavia',
  };
}
